"""Regression of the real shell style policy, including browser-style script endings."""
import pytest
import test_qa_shell as shell

SCRIPT = '<script>const text = ' + repr('<div style="color:red">') + ';'


@pytest.mark.parametrize('html', [
    '<div style="color:red">bad</div>',
    "<div STYLE='color:red'>bad</div>",
    '<div style=color:red>bad</div>',
    '<script>const safe=1;</script/><p style="color:red">bad</p>',
    '<script>const safe=1;</script bogus><p style="color:red">bad</p>',
    '<style>body{}</style/><p style="color:red">bad</p>',
    '<style>body{}</style bogus><p style="color:red">bad</p>',
    '<!--><p style="color:red">bad</p>',

    '<script>const safe = 1;</script ><p style="color:red">bad</p>',
])
def test_real_style_attributes_are_rejected(monkeypatch, html):
    monkeypatch.setattr(shell, 'load_index', lambda: html)
    with pytest.raises(AssertionError):
        shell.test_no_inline_style_attributes()


@pytest.mark.parametrize('html', [
    SCRIPT + '</script>', SCRIPT + '</script >', SCRIPT + '</script\n>',
    '<div data-note="style=red">safe</div>',
])
def test_javascript_strings_and_ordinary_text_are_not_attributes(monkeypatch, html):
    monkeypatch.setattr(shell, 'load_index', lambda: html)
    shell.test_no_inline_style_attributes()
