(function () {
  const SESSION_KEY = "ploan_todo_session";
  const THEME_KEY = "ploan_todo_theme";
  const config = window.APP_CONFIG || { USERS: [] };

  function applyTheme(theme) {
    const validTheme = theme === "noel" ? "noel" : "default";
    if (validTheme === "noel") {
      document.documentElement.setAttribute("data-theme", "noel");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    try {
      localStorage.setItem(THEME_KEY, validTheme);
    } catch {
      // Ignore storage errors
    }

    const options = document.querySelectorAll(".theme-option");
    options.forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-theme") === validTheme);
    });

    if (window.NOEL_SCENE) {
      if (validTheme === "noel") {
        window.NOEL_SCENE.start();
      } else {
        window.NOEL_SCENE.stop();
      }
    }
  }

  try {
    applyTheme(localStorage.getItem(THEME_KEY) || "default");
  } catch {
    applyTheme("default");
  }

  window.APP_THEME = {
    apply: applyTheme
  };

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user) {
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        username: user.username,
        displayName: user.displayName
      })
    );
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  const isLoginPage = Boolean(document.getElementById("loginForm"));
  const isBoardPage = Boolean(document.getElementById("todoTableBody"));

  if (isLoginPage) {
    if (getSession()) {
      window.location.replace("todos.html");
      return;
    }

    const form = document.getElementById("loginForm");
    const errorEl = document.getElementById("loginError");

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const username = document.getElementById("username").value.trim();
      const password = document.getElementById("password").value;

      const matched = config.USERS.find(
        (u) => u.username === username && u.password === password
      );

      if (!matched) {
        errorEl.textContent = "Tài khoản hoặc mật khẩu không đúng.";
        errorEl.hidden = false;
        return;
      }

      errorEl.hidden = true;
      setSession(matched);
      window.location.href = "todos.html";
    });
  }

  if (isBoardPage) {
    const session = getSession();
    if (!session) {
      window.location.replace("index.html");
      return;
    }

    window.CURRENT_USER = session;

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        clearSession();
        window.location.replace("index.html");
      });
    }
  }
})();
