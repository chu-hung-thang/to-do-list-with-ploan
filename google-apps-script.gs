/**
 * Google Apps Script dùng để kết nối trang web To-Do List với Google Sheet của bạn.
 * Cách cài đặt:
 * 1. Mở Google Sheet của bạn -> Tiện ích mở rộng (Extensions) -> Apps Script.
 * 2. Xóa code mặc định, dán toàn bộ file này vào và bấm Lưu.
 * 3. Bấm Triển khai (Deploy) -> Tùy chọn triển khai mới (New deployment) -> Loại: Ứng dụng web (Web app).
 *    - Thực thi với tư cách: Tôi (Me)
 *    - Ai có quyền truy cập: Bất kỳ ai (Anyone)
 * 4. Copy URL Web App dán vào GOOGLE_SCRIPT_URL trong file config.js.
 */

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["ID", "Công việc", "Hoàn thành", "Người đề xuất", "Ngày tạo"]);
  }
  return sheet;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function formatDateValue_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]") {
    return isNaN(val.getTime()) ? "" : val.toISOString();
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? String(val) : d.toISOString();
}

function doGet() {
  try {
    const sheet = getSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse_({ ok: true, items: [] });
    }

    const values = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
    const items = values
      .filter(function (row) {
        return row[0] !== "" || row[1] !== "";
      })
      .map(function (row) {
        return {
          id: String(row[0]),
          title: String(row[1]),
          completed: row[2] === true || String(row[2]).toUpperCase() === "TRUE",
          proposer: String(row[3] || ""),
          createdAt: formatDateValue_(row[4])
        };
      });

    return jsonResponse_({ ok: true, items: items });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const sheet = getSheet_();
    const action = payload.action;

    if (action === "add") {
      const item = payload.item;
      sheet.appendRow([
        item.id,
        item.title,
        Boolean(item.completed),
        item.proposer || "",
        item.createdAt ? new Date(item.createdAt) : new Date()
      ]);
      return jsonResponse_({ ok: true });
    }

    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse_({ ok: false, error: "Không tìm thấy dữ liệu" });
    }

    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    let targetRow = -1;
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(payload.id)) {
        targetRow = i + 2;
        break;
      }
    }

    if (targetRow === -1) {
      return jsonResponse_({ ok: false, error: "Không tìm thấy công việc" });
    }

    if (action === "toggle") {
      sheet.getRange(targetRow, 3).setValue(Boolean(payload.completed));
      return jsonResponse_({ ok: true });
    }

    if (action === "delete") {
      sheet.deleteRow(targetRow);
      return jsonResponse_({ ok: true });
    }

    return jsonResponse_({ ok: false, error: "Hành động không hợp lệ" });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}
