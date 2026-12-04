"""Exercise the real PDF/cryptography packages, independent of provider services."""
import io

from pypdf import PdfReader, PdfWriter
from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject


def make_pdf(encrypted=False):
    writer = PdfWriter()
    page = writer.add_blank_page(width=200, height=100)
    font = DictionaryObject({
        NameObject('/Type'): NameObject('/Font'),
        NameObject('/Subtype'): NameObject('/Type1'),
        NameObject('/BaseFont'): NameObject('/Helvetica'),
    })
    page[NameObject('/Resources')] = DictionaryObject({
        NameObject('/Font'): DictionaryObject({NameObject('/F1'): writer._add_object(font)}),
    })
    stream = DecodedStreamObject()
    stream.set_data(b'BT /F1 12 Tf 10 50 Td (APGI security migration) Tj ET')
    page[NameObject('/Contents')] = writer._add_object(stream)
    if encrypted:
        writer.encrypt('synthetic-test-password', algorithm='AES-256')
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def test_real_pdf_text_extraction_through_both_gateway_paths():
    from routers.kuc_routes import _extract_text_from_pdf as kuc_extract
    from services.parsing import _extract_text_from_pdf as parsing_extract
    content = make_pdf()
    assert 'APGI security migration' in kuc_extract(content)
    assert 'APGI security migration' in parsing_extract(content)


def test_real_pdf_aes256_roundtrip_uses_updated_crypto_backend():
    reader = PdfReader(io.BytesIO(make_pdf(encrypted=True)))
    assert reader.is_encrypted
    assert reader.decrypt('synthetic-test-password')
    assert 'APGI security migration' in reader.pages[0].extract_text()
