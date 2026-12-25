"""Run from app root with a local server on port 5173 and Python Playwright."""
from playwright.sync_api import sync_playwright
from docx import Document
from tempfile import TemporaryDirectory
from pathlib import Path
with sync_playwright() as pw, TemporaryDirectory() as tmp:
 browser=pw.chromium.launch()
 page=browser.new_page()
 page.set_default_timeout(6000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(e))
 page.on('request',lambda r:errors.append(r.url) if not r.url.startswith(('http://127.0.0.1:5173','data:','blob:')) else None)
 page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:5173',wait_until='networkidle')
 def click(s):page.get_by_text(s,exact=True).first.click()
 click('Tạo gói thầu')
 page.locator('dialog input[type=file]').set_input_files('samples/HSMT.pdf')
 page.get_by_text('HSMT.pdf',exact=True).wait_for()
 assert page.locator('dialog form input').first.input_value()=='Xây dựng cầu Bình Minh'
 page.locator('dialog form input').nth(1).fill('TEST01')
 page.locator('dialog form button').click()
 page.locator('main table tbody tr').first.wait_for()
 assert page.locator('main table tbody tr').count()==5
 click('Nhập năng lực doanh nghiệp')
 for el,v in zip(page.locator('dialog form input, dialog textarea').all(),['Demo','120','150','180','10','85\n62','Giám sát hạng II']):el.fill(v)
 click('Lưu năng lực')
 page.get_by_text('100% · Đạt').wait_for()
 click('Tài liệu')
 inputs=page.locator('main input[type=file]')
 inputs.nth(1).set_input_files('samples/BOQ.csv')
 page.get_by_text('BOQ.csv').wait_for()
 inputs.nth(2).set_input_files('samples/BPTC.pdf')
 page.get_by_text('BPTC.pdf').wait_for()
 page.locator('.tabs button').last.click()
 page.get_by_text('4 cảnh báo cần xử lý').wait_for()
 page.locator('article .link').first.click()
 assert 'Đông Hải' in page.locator('mark').inner_text()
 page.keyboard.press('Escape')
 page.locator('article input').first.fill('Đã đối chiếu bản gốc')
 page.locator('article select').first.select_option('Đã xử lý')
 page.locator('article form button').first.click()
 page.get_by_text('3 cảnh báo cần xử lý').wait_for()
 page.reload(wait_until='networkidle')
 click('Tiếp tục rà soát')
 page.get_by_text('3 cảnh báo cần xử lý').wait_for()
 with page.expect_download() as info: click('Xuất báo cáo')
 assert 'Đã đối chiếu bản gốc' in info.value.path().read_text(encoding='utf-8')
 click('Tài liệu')
 d=Document()
 d.add_paragraph('Địa điểm: Hà Nội')
 d.add_page_break()
 d.add_paragraph('Cấp công trình: III')
 doc=Path(tmp)/'test.docx'
 d.save(doc)
 inputs.last.set_input_files(doc)
 page.get_by_text('test.docx').wait_for()
 page.locator('.tabs button').last.click()
 page.get_by_text('BPTC · Phần 2').first.wait_for()
 page.set_viewport_size({'width':390,'height':844})
 assert page.evaluate('document.body.scrollWidth<=390')
 assert not errors,errors
 print('PASS · PDF, CSV, DOCX, scoring, citations, review, persistence, report, mobile, no external requests')
 browser.close()

