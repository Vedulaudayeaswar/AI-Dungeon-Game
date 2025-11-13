// Authentication Page JavaScript
document.addEventListener("DOMContentLoaded", function () {
  initializeAuth();
  addPageTransitions();
});

function initializeAuth() {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");

  if (loginForm) {
    loginForm.addEventListener("submit", handleLogin);
  }

  if (registerForm) {
    registerForm.addEventListener("submit", handleRegister);
  }
}

function addPageTransitions() {
  const inputFields = document.querySelectorAll("input");

  inputFields.forEach((input) => {
    input.addEventListener("focus", function () {
      this.parentElement.classList.add("focused");
    });

    input.addEventListener("blur", function () {
      if (!this.value) {
        this.parentElement.classList.remove("focused");
      }
    });
  });
}

function switchToRegister() {
  const loginPage = document.getElementById("loginPage");
  const registerPage = document.getElementById("registerPage");

  loginPage.classList.remove("active");
  registerPage.classList.add("active");
}

function switchToLogin() {
  const loginPage = document.getElementById("loginPage");
  const registerPage = document.getElementById("registerPage");

  registerPage.classList.remove("active");
  loginPage.classList.add("active");
}

async function handleLogin(event) {
  event.preventDefault();

  const formData = new FormData(event.target);
  const username = formData.get("username");
  const password = formData.get("password");

  try {
    // Call backend API
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();

    if (data.success) {
      // Store current user session
      localStorage.setItem(
        "currentUser",
        JSON.stringify({
          id: data.user.id,
          username: data.user.username,
          email: data.user.email,
          totalScore: data.user.totalScore,
          highestLevel: data.user.highestLevel,
          gamesPlayed: data.user.gamesPlayed,
          loginTime: new Date().toISOString(),
        })
      );

      // Reset level progress on login (use ARRAY for completed levels)
      localStorage.setItem(
        "levelProgress",
        JSON.stringify({
          completedLevels: [],
          totalLevels: 5,
          currentLevel: 1,
        })
      );

      showSuccessModal(`Welcome back, ${username}!`);
    } else {
      showErrorModal(
        data.error || "Invalid username or password. Please try again."
      );
    }
  } catch (error) {
    console.error("Login error:", error);
    showErrorModal("Connection error. Please try again.");
  }
}

async function handleRegister(event) {
  event.preventDefault();

  const formData = new FormData(event.target);
  const username = formData.get("username");
  const email = formData.get("email");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");

  // Validation
  if (password !== confirmPassword) {
    showErrorModal("Passwords do not match!");
    return;
  }

  if (password.length < 6) {
    showErrorModal("Password must be at least 6 characters long!");
    return;
  }

  try {
    // Call backend API
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, email, password }),
    });

    const data = await response.json();

    if (data.success) {
      // Store current user session
      localStorage.setItem(
        "currentUser",
        JSON.stringify({
          id: data.user.id,
          username: data.user.username,
          email: data.user.email,
          totalScore: 0,
          highestLevel: 0,
          gamesPlayed: 0,
          loginTime: new Date().toISOString(),
        })
      );

      // Initialize level progress (use ARRAY for completed levels)
      localStorage.setItem(
        "levelProgress",
        JSON.stringify({
          completedLevels: [],
          totalLevels: 5,
          currentLevel: 1,
        })
      );

      showSuccessModal(
        `Registration successful! Welcome to the realm, ${username}!`
      );
    } else {
      showErrorModal(data.error || "Registration failed. Please try again.");
    }
  } catch (error) {
    console.error("Registration error:", error);
    showErrorModal("Connection error. Please try again.");
  }
}

function showSuccessModal(message) {
  const modal = document.getElementById("successModal");
  const messageElement = document.getElementById("successMessage");

  messageElement.textContent = message;
  modal.style.display = "flex";

  // Add entrance animation
  setTimeout(() => {
    modal.classList.add("show");
  }, 100);
}

function showErrorModal(message) {
  const modal = document.getElementById("errorModal");
  const messageElement = document.getElementById("errorMessage");

  messageElement.textContent = message;
  modal.style.display = "flex";

  // Add entrance animation
  setTimeout(() => {
    modal.classList.add("show");
  }, 100);
}

function closeModal() {
  const modals = document.querySelectorAll(".modal");
  modals.forEach((modal) => {
    modal.classList.remove("show");
    setTimeout(() => {
      modal.style.display = "none";
    }, 300);
  });
}

// FIXED: Navigation function with correct route
function proceedToLevels() {
  // Add transition effect
  document.body.style.transition = "opacity 0.5s ease-in-out";
  document.body.style.opacity = "0";

  setTimeout(() => {
    // Navigate to levels page (correct route)
    window.location.href = "/levels";
  }, 500);
}

// Add magical effects to buttons
document.addEventListener("DOMContentLoaded", function () {
  const magicalButtons = document.querySelectorAll(".magical-btn");

  magicalButtons.forEach((button) => {
    button.addEventListener("mouseenter", function () {
      this.style.transform = "translateY(-2px)";
    });

    button.addEventListener("mouseleave", function () {
      this.style.transform = "translateY(0)";
    });
  });
});
