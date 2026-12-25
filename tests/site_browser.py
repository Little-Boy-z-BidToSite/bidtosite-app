"""Run against local Vite in a fresh Chromium profile."""
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as pw:
    b = pw.chromium.launch()
    p = b.new_page(locale="vi-VN",viewport={"width":1150,"height":900})
    p.set_default_timeout(5000)
    p.goto("http://127.0.0.1:5173",wait_until="networkidle")
    def open_site():
        p.locator("button.nav.quick").filter(has_text="An Phú").first.click()
        p.locator(".tabs button").filter(has_text="Khảo sát").click()
    open_site()
    s = p.locator(".site")
    box = p.locator(".sc-summary")
    s.get_by_text("Nạp ví dụ VT-07").click()
    s.get_by_label("Người rà kết").fill("KS-01")
    for code in ["VT-07","TC-03"]:
        box.get_by_text("Xác nhận "+code).click()
    assert box.inner_text().count("Đã rà")==2
    if len(sys.argv)>1:
        box.screenshot(path=sys.argv[1])
    s.get_by_label("Dòng báo giá").fill("Đã bao gồm phí trung chuyển")
    assert "Chờ xác minh" in box.inner_text() and "3,8%" not in box.inner_text()
    s.get_by_label("Phạm vi người").select_option("included")
    s.get_by_label("Đã đối chiếu").check()
    assert box.locator("strong").first.inner_text()=="0 đ" and "5%" in box.inner_text()
    assert box.inner_text().count("Đã rà")==1 and "Thiếu 2 đêm" in box.inner_text()
    p.wait_for_timeout(500)
    p.reload(wait_until="networkidle")
    open_site()
    assert "VT-07 mở lại" in s.inner_text() and "Đã rà" in box.inner_text()
    with p.expect_download() as dl:
        p.get_by_text("Xuất báo cáo",exact=True).click()
    out=dl.value.path().read_text(encoding="utf8")
    assert "TC-03 • Thiếu 2 đêm" in out and "VT-07 • 0 đ" in out
    s.get_by_label("Người rà kết").fill("QS")
    box.get_by_text("Xác nhận VT-07").click()
    upload=s.locator('input[type=file]')
    upload.set_input_files(dict(name="x.txt",mimeType="text/plain",buffer=b"bad"))
    assert "Kiểm tra định dạng" in s.inner_text()
    upload.set_input_files(dict(name="private.png",mimeType="image/png",buffer=box.screenshot()))
    s.get_by_text("Lưu ảnh và rà lại VT-07").click()
    assert "Chờ xác minh" in box.inner_text() and "Đã rà" in box.inner_text()
    p.reload(wait_until="networkidle")
    open_site()
    s.get_by_alt_text("Ảnh tại vị trí khảo sát").wait_for()
    with p.expect_download() as dl:
        p.get_by_text("Xuất báo cáo",exact=True).click()
    out=dl.value.path().read_text(encoding="utf8")
    assert "Có ảnh đối chiếu" in out and "private.png" not in out and "base64" not in out
    p.once("dialog",lambda d:d.accept())
    s.get_by_text("Xóa ảnh").click()
    assert not s.locator("img").count()
    p.set_viewport_size({"width":390,"height":844})
    assert s.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    b.close()
    print("Site signoff, reload, report and mobile OK")

