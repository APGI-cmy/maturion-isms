"""Extract executable HTML contexts without running them or fetching script URLs.

Script bodies retain their original lines. Attribute findings point to the
containing start tag; function wrapping preserves event-handler return syntax.
Unsupported nested documents fail closed rather than claiming JS coverage.
"""
from html.parser import HTMLParser
from pathlib import Path
import hashlib
import re

JS_TYPES = {
    '', 'module', 'application/ecmascript', 'application/javascript',
    'application/x-ecmascript', 'application/x-javascript', 'text/ecmascript',
    'text/javascript', 'text/jscript', 'text/livescript',
    'text/x-ecmascript', 'text/x-javascript',
    *(f'text/javascript1.{n}' for n in range(6)),
}


class ExecutableHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.units = []
        self.errors = []
        self.script = None
        self.external_scripts = 0
        self.inert_scripts = 0

    def handle_starttag(self, tag, attrs):
        line, column = self.getpos()
        # HTML duplicate attributes use their first value, not their last.
        values = {}
        for name, value in attrs:
            values.setdefault(name, value)
        for name, value in values.items():
            if value is None:
                continue
            if name == 'srcdoc' and value.strip():
                self.errors.append({'line': line, 'code': 'Unsupported embedded srcdoc document'})
            if name.startswith('on') and len(name) > 2 and value.strip():
                self.units.append((line, column, 'handler',
                                   'function __html_handler__(event){' + value + '\n}'))
            # The URL parser removes ASCII tab/newline characters from schemes.
            url = re.sub(r'[\t\r\n]', '', value).lstrip(''.join(map(chr, range(33))))
            if url.lower().startswith('javascript:'):
                self.units.append((line, column, 'javascript-url', url[len('javascript:'):]))
            if url.lower().startswith(('data:text/html', 'data:application/xhtml+xml')):
                self.errors.append({'line': line, 'code': 'Unsupported embedded data document'})
        if tag == 'script':
            if self.script is not None:
                self.errors.append({'line': line, 'code': 'Nested script extraction ambiguity'})
                return
            kind = (values.get('type') or '').strip().lower().split(';', 1)[0]
            if 'src' in values:
                self.external_scripts += 1
                return
            if kind not in JS_TYPES:
                self.inert_scripts += 1
                return
            self.script = {'line': line, 'column': column, 'parts': []}

    def handle_startendtag(self, tag, attrs):
        # In text/html a script is not a void element, even when written <script/>.
        self.handle_starttag(tag, attrs)
        if tag != 'script':
            self.handle_endtag(tag)

    def handle_data(self, data):
        if self.script is not None:
            if not self.script['parts']:
                self.script['line'], self.script['column'] = self.getpos()
            self.script['parts'].append(data)

    def handle_endtag(self, tag):
        if tag == 'script' and self.script is not None:
            self.units.append((self.script['line'], self.script['column'], 'script',
                               ''.join(self.script['parts'])))
            self.script = None

    def finish(self):
        self.close()
        if self.script is not None:
            self.errors.append({'line': self.script['line'], 'code': 'Unclosed executable script'})


def extract_html_sources(root: Path, names, destination: Path):
    mapping, inventory, errors = {}, [], []
    for name in names:
        parser = ExecutableHTML()
        try:
            parser.feed((root / name).read_text(encoding='utf-8-sig'))
            parser.finish()
        except (UnicodeError, ValueError, OSError):
            errors.append({'path': name, 'code': 'HTML extraction failed'})
            continue
        errors.extend(dict(row, path=name) for row in parser.errors)
        inventory.append({'path': name, 'executable_contexts': len(parser.units),
                          'inline_scripts': sum(x[2] == 'script' for x in parser.units),
                          'event_handlers': sum(x[2] == 'handler' for x in parser.units),
                          'javascript_urls': sum(x[2] == 'javascript-url' for x in parser.units),
                          'external_scripts': parser.external_scripts,
                          'inert_scripts': parser.inert_scripts})
        for number, (line, column, kind, body) in enumerate(parser.units):
            path = destination / (hashlib.sha256(name.encode()).hexdigest()[:16] + f'-{number}.js')
            path.write_text('\n' * (line - 1) + ' ' * column + body, encoding='utf-8')
            mapping[str(path.resolve())] = {'path': name, 'context': kind}
    return mapping, inventory, errors
