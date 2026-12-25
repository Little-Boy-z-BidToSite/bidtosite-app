"""Playwright smoke test using only synthetic bids in a disposable browser profile."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={"width":1340,"height":900})
    page.set_default_timeout(5000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1:5173/") else r.abort())
    page.goto("http://127.0.0.1:5173",wait_until="networkidle")
    def edit(name):
        page.locator("button.nav.quick").filter(has_text=name).first.click()
        page.locator(".tabs button").nth(1).click()
    def fill(label,value):
        page.get_by_label(label,exact=True).fill(value)
    edit("Bình Minh")
    fill("Lịch huy động máy","M01;15/01/2027;20/01/2027")
    page.get_by_text("Đã lưu lịch máy",exact=True).wait_for()
    edit("An Phú")
    fill("Lịch huy động máy","M01;10/01/2027;15/01/2027")
    fill("Bảng giá từng dòng","A01;10;120000;1220000\nB02;5;80000;380000")
    page.get_by_text("Đã lưu bảng giá",exact=True).wait_for()
    page.reload(wait_until="networkidle")
    edit("An Phú")
    panel=page.locator(".planning")
    assert panel.locator(".notice").count()==3
    for text in ["M01 trùng XD-03","15/01/2027","+20.000 đ","-20.000 đ"]:
        assert text in panel.inner_text()
    if len(sys.argv)>1:
        page.mouse.move(0,0)
        panel.screenshot(path=sys.argv[1])
    with page.expect_download() as single:
        page.get_by_text("Xuất báo cáo",exact=True).click()
    limited=Path(single.value.path()).read_text(encoding="utf8")
    assert "Phạm vi một gói" in limited and "XD-03" not in limited
    page.once("dialog",lambda d:d.accept())
    with page.expect_download() as download:
        page.get_by_text("Xuất liên gói",exact=True).click()
    report=Path(download.value.path()).read_text(encoding="utf8")
    for text in ["M01 trùng XD-03","Tổng đã nhập 1.600.000 đ · tính lại 1.600.000 đ","+20.000 đ","-20.000 đ"]:
        assert text in report
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.body.scrollWidth<=390")
    fill("Lịch huy động máy","M01;10/01/2027;14/01/2027")
    assert panel.locator(".notice").count()==2
    fill("Bảng giá từng dòng","A01;10;120000;1200000\nB02;5;80000;400000")
    assert panel.locator(".notice").count()==0
    print("PASS: two bids, reload, 3 separate flags, exported figures, mobile, corrections.")
    browser.close()
