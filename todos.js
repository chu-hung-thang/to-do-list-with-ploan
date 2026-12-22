(function () {
  const LOCAL_STORAGE_KEY = "ploan_todo_items_fallback";
  const config = window.APP_CONFIG || {};
  const scriptUrl = (config.GOOGLE_SCRIPT_URL || "").trim();
  const useGoogleSheet = scriptUrl.length > 0;

  const tableBody = document.getElementById("todoTableBody");
  const completedTableBody = document.getElementById("completedTableBody");
  const completedSection = document.getElementById("completedSection");
  const toggleCompletedBtn = document.getElementById("toggleCompletedBtn");
  const completedCountEl = document.getElementById("completedCount");

  const addForm = document.getElementById("addTaskForm");
  const taskInput = document.getElementById("taskInput");
  const proposerInput = document.getElementById("proposerInput");
  const addTaskBtn = document.getElementById("addTaskBtn");
  const refreshBtn = document.getElementById("refreshBtn");
  const themeBtn = document.getElementById("themeBtn");
  const themeMenu = document.getElementById("themeMenu");
  const themeOptions = document.querySelectorAll(".theme-option");
  const syncStatus = document.getElementById("syncStatus");
  const taskSummary = document.getElementById("taskSummary");

  const confirmModal = document.getElementById("confirmModal");
  const confirmTitle = document.getElementById("confirmTitle");
  const confirmMessage = document.getElementById("confirmMessage");
  const confirmCancelBtn = document.getElementById("confirmCancelBtn");
  const confirmOkBtn = document.getElementById("confirmOkBtn");

  if (!tableBody || !completedTableBody || !window.CURRENT_USER) {
    return;
  }

  // Mặc định điền tên tài khoản đang đăng nhập vào ô Người đề xuất (không cho sửa)
  const currentAccountName =
    window.CURRENT_USER.displayName || window.CURRENT_USER.username || "";
  proposerInput.value = currentAccountName;
  proposerInput.readOnly = true;

  let todos = [];
  let isBusy = false;

  function setStatus(message, type) {
    syncStatus.textContent = message;
    syncStatus.className = "sync-status" + (type ? " " + type : "");
  }

  function formatDate(dateStr, fallbackId) {
    let source = dateStr;
    if (!source && fallbackId) {
      const ts = Number(String(fallbackId).split("_")[0]);
      if (!Number.isNaN(ts) && ts > 1000000000000) {
        source = ts;
      }
    }
    if (!source) return "—";
    const d = new Date(source);
    if (Number.isNaN(d.getTime())) return String(source);
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  }

  function updateSummary() {
    const total = todos.length;
    const done = todos.filter((item) => item.completed).length;
    const pending = total - done;
    completedCountEl.textContent = String(done);
    taskSummary.textContent = `Cần làm: ${pending} | Đã xong: ${done}`;
  }

  function showConfirm(title, message) {
    return new Promise((resolve) => {
      confirmTitle.textContent = title;
      confirmMessage.textContent = message;
      confirmModal.hidden = false;

      function cleanup(result) {
        confirmModal.hidden = true;
        confirmOkBtn.removeEventListener("click", onOk);
        confirmCancelBtn.removeEventListener("click", onCancel);
        confirmModal.removeEventListener("click", onBackdrop);
        resolve(result);
      }

      function onOk() {
        cleanup(true);
      }

      function onCancel() {
        cleanup(false);
      }

      function onBackdrop(e) {
        if (e.target === confirmModal) {
          cleanup(false);
        }
      }

      confirmOkBtn.addEventListener("click", onOk);
      confirmCancelBtn.addEventListener("click", onCancel);
      confirmModal.addEventListener("click", onBackdrop);
    });
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLocal(items) {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  }

  async function apiGet() {
    if (!useGoogleSheet) {
      return loadLocal();
    }

    const res = await fetch(scriptUrl, { method: "GET" });
    if (!res.ok) {
      throw new Error("Không thể tải dữ liệu từ.");
    }
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || "Lỗi.");
    }
    return Array.isArray(data.items) ? data.items : [];
  }

  async function apiPost(payload) {
    if (!useGoogleSheet) {
      const items = loadLocal();
      if (payload.action === "add") {
        items.push(payload.item);
      } else if (payload.action === "toggle") {
        const target = items.find((i) => i.id === payload.id);
        if (target) target.completed = payload.completed;
      } else if (payload.action === "delete") {
        const next = items.filter((i) => i.id !== payload.id);
        saveLocal(next);
        return next;
      }
      saveLocal(items);
      return items;
    }

    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      throw new Error("Không thể cập nhật.");
    }
    const data = await res.json();
    if (!data.ok) {
      throw new Error(data.error || "Lỗi khi ghi.");
    }
    return null;
  }

  function renderRows(targetBody, list, emptyText, allowDelete) {
    const colCount = allowDelete ? 6 : 5;
    if (list.length === 0) {
      targetBody.innerHTML =
        `<tr><td colspan="${colCount}" class="empty-state">${emptyText}</td></tr>`;
      return;
    }

    targetBody.innerHTML = "";

    list.forEach((item, index) => {
      const tr = document.createElement("tr");

      const sttTd = document.createElement("td");
      sttTd.className = "cell-stt";
      sttTd.setAttribute("data-label", "STT");
      sttTd.textContent = String(index + 1);

      const titleTd = document.createElement("td");
      titleTd.className = "cell-task";
      titleTd.setAttribute("data-label", "Công việc");
      const titleSpan = document.createElement("span");
      titleSpan.className = "task-title" + (item.completed ? " completed" : "");
      titleSpan.textContent = item.title;
      titleTd.appendChild(titleSpan);

      const doneTd = document.createElement("td");
      doneTd.className = "cell-done";
      doneTd.setAttribute("data-label", "Hoàn thành");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "todo-checkbox";
      checkbox.checked = Boolean(item.completed);
      checkbox.setAttribute("aria-label", "Đánh dấu hoàn thành: " + item.title);
      checkbox.addEventListener("change", () =>
        handleToggleWithConfirm(item, checkbox)
      );
      doneTd.appendChild(checkbox);

      const proposerTd = document.createElement("td");
      proposerTd.className = "cell-proposer";
      proposerTd.setAttribute("data-label", "Người đề xuất");
      proposerTd.textContent = item.proposer || "";

      const dateTd = document.createElement("td");
      dateTd.className = "cell-date";
      dateTd.setAttribute("data-label", "Ngày đề xuất");
      dateTd.textContent = formatDate(item.createdAt, item.id);

      tr.appendChild(sttTd);
      tr.appendChild(titleTd);
      tr.appendChild(doneTd);
      tr.appendChild(proposerTd);
      tr.appendChild(dateTd);

      if (allowDelete) {
        const actionTd = document.createElement("td");
        actionTd.className = "col-action";
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-delete";
        delBtn.textContent = "Xóa";
        delBtn.addEventListener("click", () => handleDelete(item.id));
        actionTd.appendChild(delBtn);
        tr.appendChild(actionTd);
      }

      targetBody.appendChild(tr);
    });
  }

  function renderTables() {
    updateSummary();
    const pendingList = todos.filter((item) => !item.completed);
    const completedList = todos.filter((item) => item.completed);

    renderRows(
      tableBody,
      pendingList,
      "Chưa có công việc nào cần làm. Hãy thêm việc ở ô phía trên!",
      true
    );
    renderRows(
      completedTableBody,
      completedList,
      "Chưa có công việc nào đã hoàn thành.",
      false
    );
  }

  async function loadTodos() {
    setStatus(
      useGoogleSheet ? "Đang đồng bộ..." : "Đang tải...",
      ""
    );
    try {
      todos = await apiGet();
      renderTables();
      if (useGoogleSheet) {
        setStatus("Đã kết nối", "ok");
      } else {
        setStatus("Chế độ tạm trên trình duyệt", "warn");
      }
    } catch (err) {
      setStatus(err.message || "Lỗi kết nối", "err");
    }
  }

  async function handleAdd(event) {
    event.preventDefault();
    if (isBusy) return;

    const title = taskInput.value.trim();
    const proposer = currentAccountName;
    if (!title) return;

    const newItem = {
      id: String(Date.now()) + "_" + Math.random().toString(36).slice(2, 7),
      title: title,
      completed: false,
      proposer: proposer,
      createdAt: new Date().toISOString()
    };

    isBusy = true;
    addTaskBtn.disabled = true;
    setStatus("Đang lưu công việc...", "");

    try {
      await apiPost({ action: "add", item: newItem });
      todos.push(newItem);
      taskInput.value = "";
      taskInput.focus();
      renderTables();
      setStatus(
        useGoogleSheet ? "Đã lưu" : "Đã lưu tạm trên trình duyệt",
        useGoogleSheet ? "ok" : "warn"
      );
    } catch (err) {
      setStatus(err.message || "Không thể thêm công việc", "err");
    } finally {
      isBusy = false;
      addTaskBtn.disabled = false;
    }
  }

  async function handleToggleWithConfirm(item, checkbox) {
    const nextState = checkbox.checked;
    const title = nextState ? "Xác nhận hoàn thành" : "Chuyển lại việc cần làm";
    const message = nextState
      ? `` : ``;

    const confirmed = await showConfirm(title, message);
    if (!confirmed) {
      checkbox.checked = !nextState;
      return;
    }

    const prev = item.completed;
    item.completed = nextState;
    renderTables();
    setStatus("Đang cập nhật trạng thái...", "");

    try {
      await apiPost({ action: "toggle", id: item.id, completed: nextState });
      setStatus(
        useGoogleSheet ? "Đã cập nhật" : "Đã lưu tạm trên trình duyệt",
        useGoogleSheet ? "ok" : "warn"
      );
    } catch (err) {
      item.completed = prev;
      renderTables();
      setStatus(err.message || "Không thể cập nhật trạng thái", "err");
    }
  }

  async function handleDelete(id) {
    const prevTodos = todos.slice();
    todos = todos.filter((item) => item.id !== id);
    renderTables();
    setStatus("Đang xóa công việc...", "");

    try {
      await apiPost({ action: "delete", id: id });
      setStatus(
        useGoogleSheet ? "Đã xóa" : "Đã xóa tạm trên trình duyệt",
        useGoogleSheet ? "ok" : "warn"
      );
    } catch (err) {
      todos = prevTodos;
      renderTables();
      setStatus(err.message || "Không thể xóa công việc", "err");
    }
  }

  toggleCompletedBtn.addEventListener("click", function () {
    const isHidden = completedSection.hidden;
    completedSection.hidden = !isHidden;
    toggleCompletedBtn.setAttribute("aria-expanded", String(isHidden));
  });

  addForm.addEventListener("submit", handleAdd);
  refreshBtn.addEventListener("click", loadTodos);

  if (themeBtn && themeMenu) {
    function closeThemeMenu() {
      themeMenu.hidden = true;
      themeBtn.setAttribute("aria-expanded", "false");
    }

    themeBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      const willOpen = themeMenu.hidden;
      themeMenu.hidden = !willOpen;
      themeBtn.setAttribute("aria-expanded", String(willOpen));
    });

    themeOptions.forEach((option) => {
      option.addEventListener("click", function () {
        const selected = option.getAttribute("data-theme") || "default";
        if (window.APP_THEME) {
          window.APP_THEME.apply(selected);
        }
        closeThemeMenu();
      });
    });

    document.addEventListener("click", function (event) {
      if (!themeMenu.hidden && !themeMenu.contains(event.target) && event.target !== themeBtn) {
        closeThemeMenu();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !themeMenu.hidden) {
        closeThemeMenu();
      }
    });
  }

  loadTodos();
})();
