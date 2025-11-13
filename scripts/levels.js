// Levels Page JavaScript with Graph Structure
document.addEventListener("DOMContentLoaded", function () {
  checkAuthentication();
  initializeLevelGraph();
  loadUserProgress();
});

let currentUser = null;
let selectedLevel = null;
let selectedDifficulty = null;
let levelGraph = null;

function checkAuthentication() {
  const userSession = localStorage.getItem("currentUser");
  if (!userSession) {
    // Redirect to auth if not logged in
    window.location.href = "/auth";
    return;
  }

  currentUser = JSON.parse(userSession);
  document.getElementById("playerName").textContent = currentUser.username;
}

async function initializeLevelGraph() {
  try {
    // Get user's completed levels from BOTH systems
    const levelProgress = JSON.parse(
      localStorage.getItem("levelProgress") ||
        '{"completedLevels": [], "totalLevels": 5, "currentLevel": 1}'
    );

    const users = JSON.parse(localStorage.getItem("gameUsers") || "[]");
    const user = users.find((u) => u.username === currentUser.username);
    const oldCompletedLevels = user?.gameProgress?.completedLevels || [];

    // Merge both completed level arrays
    const completedLevels = Array.isArray(levelProgress.completedLevels)
      ? [...new Set([...levelProgress.completedLevels, ...oldCompletedLevels])]
      : oldCompletedLevels;

    console.log(`🎮 Completed levels: [${completedLevels.join(", ")}]`);

    // Fetch level graph from backend
    const params = new URLSearchParams();
    completedLevels.forEach((level) => params.append("completed", level));

    const response = await fetch(`/api/level-graph?${params}`);
    const data = await response.json();

    if (data.success) {
      levelGraph = data;
      renderLevelGraph();
    } else {
      console.error("Failed to load level graph:", data.error);
      initializeFallbackLevels();
    }
  } catch (error) {
    console.error("Error loading level graph:", error);
    initializeFallbackLevels();
  }
}

function renderLevelGraph() {
  const container = document.querySelector(".level-path");
  if (!container) return;

  // Clear existing content
  container.innerHTML = "";

  // Create graph visualization with info panel
  const graphContainer = document.createElement("div");
  graphContainer.className = "graph-container";
  graphContainer.innerHTML = `
    <div class="graph-info-panel">
      <h3>🗺️ Trial Map</h3>
      <div class="legend">
        <div class="legend-item">
          <div class="legend-icon completed"></div>
          <span>Completed</span>
        </div>
        <div class="legend-item">
          <div class="legend-icon available"></div>
          <span>Available</span>
        </div>
        <div class="legend-item">
          <div class="legend-icon locked"></div>
          <span>Locked</span>
        </div>
      </div>
      <div class="path-info">
        <p>Complete trials to unlock new paths. Some levels have multiple routes!</p>
      </div>
    </div>
    <div class="graph-canvas">
      <svg id="levelGraphSVG" viewBox="0 0 800 600">
        <!-- Graph lines will be drawn here -->
      </svg>
      <div class="graph-nodes">
        <!-- Level nodes will be positioned here -->
      </div>
    </div>
  `;

  container.appendChild(graphContainer);

  // Position nodes and draw connections
  drawLevelGraph();
}

function drawLevelGraph() {
  const nodePositions = {
    1: { x: 400, y: 450 }, // Bottom center - starting point (moved up a bit)
    2: { x: 250, y: 300 }, // Left branch (moved closer to center)
    3: { x: 550, y: 300 }, // Right branch (moved closer to center)
    4: { x: 320, y: 150 }, // Upper left (adjusted)
    5: { x: 480, y: 80 }, // Top - final level (moved down slightly)
  };

  const svg = document.getElementById("levelGraphSVG");
  const nodesContainer = document.querySelector(".graph-nodes");

  // Clear existing elements
  svg.innerHTML = "";
  nodesContainer.innerHTML = "";

  // Draw connections
  Object.entries(levelGraph.graph).forEach(([level, connections]) => {
    const from = nodePositions[level];
    connections.forEach((toLevelNum) => {
      const to = nodePositions[toLevelNum];
      createConnection(svg, from, to, level, toLevelNum);
    });
  });

  // Create level nodes
  Object.entries(nodePositions).forEach(([level, pos]) => {
    createLevelNode(nodesContainer, parseInt(level), pos);
  });
}

function createConnection(svg, from, to, fromLevel, toLevel) {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("x1", from.x);
  line.setAttribute("y1", from.y);
  line.setAttribute("x2", to.x);
  line.setAttribute("y2", to.y);

  // Style based on availability
  const isFromCompleted = getUserLevelData(parseInt(fromLevel)).completed;
  const isToAvailable = levelGraph.available_levels.includes(parseInt(toLevel));

  if (isFromCompleted && isToAvailable) {
    line.setAttribute("class", "connection-line available");
  } else if (isFromCompleted) {
    line.setAttribute("class", "connection-line unlocked");
  } else {
    line.setAttribute("class", "connection-line locked");
  }

  svg.appendChild(line);
}

function createLevelNode(container, level, position) {
  const levelData = getUserLevelData(level);
  const isAvailable = levelGraph.available_levels.includes(level);

  const node = document.createElement("div");
  node.className = `graph-level-node ${getNodeClass(levelData, isAvailable)}`;
  node.style.left = `${position.x - 40}px`;
  node.style.top = `${position.y - 40}px`;
  node.dataset.level = level;

  // Determine tooltip position based on node location
  const tooltipPosition =
    position.y < 300 ? "position-below" : "position-above";

  node.innerHTML = `
    <div class="node-crystal">
      <div class="crystal-glow"></div>
      <div class="level-number">${level}</div>
      ${!isAvailable ? '<div class="lock-overlay">🔒</div>' : ""}
    </div>
    <div class="node-tooltip ${tooltipPosition}">
      <h4>${getLevelTitle(level)}</h4>
      <p>${getLevelDescription(level)}</p>
      <span class="node-status">${getStatusText(levelData, isAvailable)}</span>
    </div>
  `;

  if (isAvailable) {
    node.addEventListener("click", () => selectLevel(level));
    node.style.cursor = "pointer";

    // Add enhanced hover effects
    node.addEventListener("mouseenter", function () {
      this.style.transform = "scale(1.15)";
      this.style.zIndex = "10";
      this.querySelector(".crystal-glow").style.animation =
        "crystal-pulse 0.8s infinite";
      this.querySelector(".node-crystal").style.boxShadow =
        "0 0 30px rgba(255, 215, 0, 0.8)";
    });

    node.addEventListener("mouseleave", function () {
      this.style.transform = "scale(1)";
      this.style.zIndex = "2";
      this.querySelector(".node-crystal").style.boxShadow =
        "0 0 20px rgba(255, 215, 0, 0.5)";
    });
  } else {
    // Add hover effects for locked nodes too
    node.addEventListener("mouseenter", function () {
      this.style.transform = "scale(1.1)";
      this.style.zIndex = "10";
    });

    node.addEventListener("mouseleave", function () {
      this.style.transform = "scale(1)";
      this.style.zIndex = "2";
    });
  }

  container.appendChild(node);
}

function getNodeClass(levelData, isAvailable) {
  if (levelData.completed) return "completed";
  if (isAvailable) return "available";
  return "locked";
}

function getLevelTitle(level) {
  const titles = {
    1: "Whispering Shadows",
    2: "Crystal Caverns",
    3: "Flame Guardian's Lair",
    4: "Mirror of Souls",
    5: "Master's Sanctum",
  };
  return titles[level] || `Level ${level}`;
}

function getLevelDescription(level) {
  const descriptions = {
    1: "Begin your journey in the entrance chamber. Face your first mystical challenge.",
    2: "Navigate through luminescent underground passages filled with crystal formations.",
    3: "Confront the ancient fire spirit in its blazing domain of eternal flames.",
    4: "Face the mirror that reveals your deepest fears and hidden desires.",
    5: "Enter the Master's ethereal sanctum for the ultimate transcendental trial.",
  };
  return descriptions[level] || "A mysterious challenge awaits your arrival.";
}

function getStatusText(levelData, isAvailable) {
  if (levelData.completed) return "✅ Completed";
  if (isAvailable) return "⚔️ Available";
  return "🔒 Locked - Complete prerequisite trials";
}

function initializeFallbackLevels() {
  // Fallback to original linear progression if graph fails
  const levelNodes = document.querySelectorAll(".level-node");
  levelNodes.forEach((node) => {
    const level = parseInt(node.dataset.level);
    updateLevelUI(level, getUserLevelData(level));
  });
}

function loadUserProgress() {
  // Get progress from localStorage (reset on each login)
  const levelProgress = JSON.parse(
    localStorage.getItem("levelProgress") ||
      '{"completedLevels": [], "totalLevels": 5, "currentLevel": 1}'
  );

  const completedCount = Array.isArray(levelProgress.completedLevels)
    ? levelProgress.completedLevels.length
    : 0;

  // Update progress bar
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");

  if (progressFill && progressText) {
    const percentage = (completedCount / 5) * 100;
    progressFill.style.width = percentage + "%";
    progressText.textContent = `Progress: ${completedCount}/5 Trials Completed`;

    console.log(
      `📊 Progress loaded: ${completedCount}/5 (${percentage.toFixed(
        0
      )}%) - Completed levels: [${levelProgress.completedLevels.join(", ")}]`
    );
  }
}

function getUserLevelData(level) {
  // Check BOTH systems for completed levels
  // 1. Check session progress (levelProgress) - resets on login
  const levelProgress = JSON.parse(
    localStorage.getItem("levelProgress") ||
      '{"completedLevels": [], "totalLevels": 5, "currentLevel": 1}'
  );

  const isCompletedThisSession = Array.isArray(levelProgress.completedLevels)
    ? levelProgress.completedLevels.includes(level)
    : false;

  // 2. Check old system (gameUsers) - permanent storage
  const users = JSON.parse(localStorage.getItem("gameUsers") || "[]");
  const user = users.find((u) => u.username === currentUser.username);

  let isCompletedAllTime = false;
  if (user && user.gameProgress) {
    isCompletedAllTime = user.gameProgress.completedLevels.includes(level);
  }

  // Level is completed if completed in EITHER system
  const isCompleted = isCompletedThisSession || isCompletedAllTime;

  // ALL LEVELS ARE NOW UNLOCKED
  const isUnlocked = true;

  return {
    completed: isCompleted,
    unlocked: isUnlocked,
  };
}

function updateLevelUI(levelNumber, levelData) {
  const crystal = document.getElementById(`crystal${levelNumber}`);
  const status = document.getElementById(`status${levelNumber}`);
  const node = document.querySelector(`[data-level="${levelNumber}"]`);

  if (!crystal || !status || !node) return;

  // Remove existing classes
  crystal.classList.remove("completed", "unlocked", "locked");
  node.classList.remove("completed", "unlocked", "locked");

  if (levelData.completed) {
    crystal.classList.add("completed");
    node.classList.add("completed");
    status.textContent = "Completed";
    status.style.color = "#4CAF50";
  } else if (levelData.unlocked) {
    crystal.classList.add("unlocked");
    node.classList.add("unlocked");
    status.textContent = "Available";
    status.style.color = "#2196F3";
  } else {
    crystal.classList.add("locked");
    node.classList.add("locked");
    status.textContent = "Locked";
    status.style.color = "#666";
  }
}

function selectLevel(level) {
  // ALL LEVELS ARE NOW ACCESSIBLE - Remove lock check
  selectedLevel = level;
  showDifficultyModal(level);
}

function showDifficultyModal(level) {
  const modal = document.getElementById("difficultyModal");
  const title = document.getElementById("modalTitle");
  const description = document.getElementById("modalDescription");

  title.textContent = `${getLevelTitle(level)} - Choose Your Challenge`;
  description.textContent = `Select the difficulty for Level ${level}`;

  modal.style.display = "flex";
  setTimeout(() => modal.classList.add("show"), 100);
}

function selectDifficulty(difficulty) {
  selectedDifficulty = difficulty;

  console.log(
    `Selected Level: ${selectedLevel}, Difficulty: ${selectedDifficulty}`
  );

  // Store level and difficulty for the game
  localStorage.setItem(
    "gameSettings",
    JSON.stringify({
      level: selectedLevel,
      difficulty: selectedDifficulty,
      playerName: currentUser.username,
      timestamp: new Date().getTime(),
    })
  );

  console.log("Game settings stored:", localStorage.getItem("gameSettings"));

  // Close modal first
  closeDifficultyModal();

  // Small delay to ensure modal closes, then navigate
  setTimeout(() => {
    console.log("Navigating to game...");

    // Add transition effect
    document.body.style.transition = "opacity 0.5s ease-in-out";
    document.body.style.opacity = "0";

    setTimeout(() => {
      window.location.href = "/game";
    }, 500);
  }, 100);
}

function closeDifficultyModal() {
  const modal = document.getElementById("difficultyModal");
  modal.classList.remove("show");
  setTimeout(() => {
    modal.style.display = "none";
  }, 300);
}

function logout() {
  // Clear user session
  localStorage.removeItem("currentUser");
  localStorage.removeItem("gameSettings");

  // Add transition effect
  document.body.style.transition = "opacity 0.5s ease-in-out";
  document.body.style.opacity = "0";

  setTimeout(() => {
    // Navigate back to welcome page
    window.location.href = "/";
  }, 500);
}

function showNotification(message, type = "info") {
  // Create notification element
  const notification = document.createElement("div");
  notification.className = `notification ${type}`;
  notification.textContent = message;
  notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === "warning" ? "#ff9800" : "#4CAF50"};
        color: white;
        border-radius: 5px;
        z-index: 1000;
        transform: translateX(100%);
        transition: transform 0.3s ease-in-out;
        font-family: 'Cinzel', serif;
    `;

  document.body.appendChild(notification);

  // Show notification
  setTimeout(() => {
    notification.style.transform = "translateX(0)";
  }, 100);

  // Hide notification after 3 seconds
  setTimeout(() => {
    notification.style.transform = "translateX(100%)";
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 300);
  }, 3000);
}

// Add magical effects
document.addEventListener("DOMContentLoaded", function () {
  const difficultyCards = document.querySelectorAll(".difficulty-card");

  difficultyCards.forEach((card) => {
    card.addEventListener("mouseenter", function () {
      this.style.transform = "translateY(-10px) scale(1.02)";
    });

    card.addEventListener("mouseleave", function () {
      this.style.transform = "translateY(0) scale(1)";
    });
  });
});

// Leaderboard navigation function
function openLeaderboard() {
  window.location.href = "/leaderboard";
}

// Feedback Modal Functions
function openFeedbackModal() {
  const modal = document.getElementById("feedbackModal");
  const emailInput = document.getElementById("feedbackEmail");
  const messageDiv = document.getElementById("feedbackMessage");

  // Pre-fill with user's email if available
  if (currentUser && currentUser.email) {
    emailInput.value = currentUser.email;
  }

  // Clear any previous messages
  messageDiv.className = "feedback-message";
  messageDiv.textContent = "";

  modal.style.display = "flex";
}

function closeFeedbackModal() {
  const modal = document.getElementById("feedbackModal");
  modal.style.display = "none";
}

async function sendFeedbackEmail() {
  const emailInput = document.getElementById("feedbackEmail");
  const messageDiv = document.getElementById("feedbackMessage");
  const email = emailInput.value.trim();

  // Validate email
  if (!email) {
    messageDiv.className = "feedback-message error";
    messageDiv.textContent = "❌ Please enter your email address";
    return;
  }

  // Basic email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    messageDiv.className = "feedback-message error";
    messageDiv.textContent = "❌ Please enter a valid email address";
    return;
  }

  // Show loading message
  messageDiv.className = "feedback-message";
  messageDiv.style.display = "block";
  messageDiv.style.background = "rgba(255, 215, 0, 0.2)";
  messageDiv.style.borderColor = "#ffd700";
  messageDiv.style.color = "#ffd700";
  messageDiv.textContent = "✨ Sending your feedback form...";

  try {
    const response = await fetch("/api/send-feedback-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email,
        username: currentUser ? currentUser.username : "Adventurer",
      }),
    });

    const data = await response.json();

    if (data.success) {
      messageDiv.className = "feedback-message success";
      messageDiv.textContent = `✅ ${data.message}`;

      // Clear email input
      emailInput.value = "";

      // Close modal after 3 seconds
      setTimeout(() => {
        closeFeedbackModal();
      }, 3000);
    } else {
      messageDiv.className = "feedback-message error";
      messageDiv.textContent = `❌ ${data.error || "Failed to send email"}`;
    }
  } catch (error) {
    console.error("Error sending feedback email:", error);
    messageDiv.className = "feedback-message error";
    messageDiv.textContent = "❌ Network error. Please try again.";
  }
}

// Close modal when clicking outside
document.addEventListener("click", function (event) {
  const feedbackModal = document.getElementById("feedbackModal");
  if (event.target === feedbackModal) {
    closeFeedbackModal();
  }
});
