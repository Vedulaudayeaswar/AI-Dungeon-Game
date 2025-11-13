// Leaderboard JavaScript
let currentFilter = "all";
let leaderboardData = [];

// Initialize leaderboard when page loads
document.addEventListener("DOMContentLoaded", function () {
  console.log("🏆 Leaderboard page loaded");
  loadLeaderboard();
});

// Load leaderboard data from server
async function loadLeaderboard() {
  showLoading(true);
  hideStates();

  try {
    const response = await fetch("/api/leaderboard", {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    console.log("📊 Leaderboard data received:", data);

    if (data.success) {
      leaderboardData = data.leaderboard || [];
      updateStatsDisplay(data.stats || {});
      displayLeaderboard(leaderboardData);

      if (leaderboardData.length === 0) {
        showEmptyState();
      }
    } else {
      console.error("❌ Failed to load leaderboard:", data.error);
      showErrorState();
    }
  } catch (error) {
    console.error("❌ Error loading leaderboard:", error);
    showErrorState();
  } finally {
    showLoading(false);
  }
}

// Display leaderboard entries
function displayLeaderboard(data) {
  const tableBody = document.getElementById("leaderboardTableBody");

  if (!data || data.length === 0) {
    showEmptyState();
    return;
  }

  // Sort data based on current filter
  const sortedData = sortLeaderboardData(data, currentFilter);

  tableBody.innerHTML = "";

  sortedData.forEach((entry, index) => {
    const entryElement = createLeaderboardEntry(entry, index + 1);
    tableBody.appendChild(entryElement);
  });

  // Show the leaderboard content
  document.getElementById("leaderboardContent").style.display = "block";
}

// Create individual leaderboard entry
function createLeaderboardEntry(entry, rank) {
  const entryDiv = document.createElement("div");
  entryDiv.className = "leaderboard-entry";
  entryDiv.onclick = () => showPlayerDetails(entry);

  // Get rank class for special styling
  let rankClass = "";
  if (rank === 1) rankClass = "first";
  else if (rank === 2) rankClass = "second";
  else if (rank === 3) rankClass = "third";

  // Calculate completion percentage
  const highestLevel = entry.highestLevel || entry.highest_level || 0;
  const completionPercentage = (highestLevel / 5) * 100;

  // Format date
  const date = new Date(entry.lastActive || entry.last_active);
  const formattedDate = date.toLocaleDateString();

  // Get total score
  const totalScore = entry.totalScore || entry.total_score || 0;

  entryDiv.innerHTML = `
        <div class="rank ${rankClass}">${getRankDisplay(rank)}</div>
        <div class="player-info">
            <div class="player-avatar">${entry.username
              .charAt(0)
              .toUpperCase()}</div>
            <div class="player-name">${entry.username}</div>
        </div>
        <div class="level-badge level-${highestLevel}">Level ${highestLevel}</div>
        <div class="score">${totalScore.toLocaleString()}</div>
        <div class="completion">
            <div class="completion-bar">
                <div class="completion-fill" style="width: ${completionPercentage}%"></div>
            </div>
            <div>${Math.round(completionPercentage)}%</div>
        </div>
        <div class="date">${formattedDate}</div>
    `;

  return entryDiv;
}

// Get rank display with special symbols for top 3
function getRankDisplay(rank) {
  switch (rank) {
    case 1:
      return "🥇";
    case 2:
      return "🥈";
    case 3:
      return "🥉";
    default:
      return `#${rank}`;
  }
}

// Sort leaderboard data based on filter
function sortLeaderboardData(data, filter) {
  switch (filter) {
    case "level":
      return [...data].sort((a, b) => {
        if (b.highestLevel !== a.highestLevel) {
          return b.highestLevel - a.highestLevel;
        }
        return b.totalScore - a.totalScore;
      });
    case "score":
      return [...data].sort((a, b) => b.totalScore - a.totalScore);
    case "recent":
      return [...data].sort(
        (a, b) => new Date(b.lastActive) - new Date(a.lastActive)
      );
    case "all":
    default:
      // Default: sort by highest level, then by score
      return [...data].sort((a, b) => {
        if (b.highestLevel !== a.highestLevel) {
          return b.highestLevel - a.highestLevel;
        }
        return b.totalScore - a.totalScore;
      });
  }
}

// Update stats display
function updateStatsDisplay(stats) {
  document.getElementById("totalPlayers").textContent =
    stats.totalPlayers || stats.total_players || 0;
  document.getElementById("completedLevels").textContent =
    stats.totalCompletions || stats.total_completions || 0;
  document.getElementById("topScore").textContent = (
    stats.highestScore ||
    stats.highest_score ||
    0
  ).toLocaleString();
}

// Filter leaderboard
function filterLeaderboard(filterType) {
  currentFilter = filterType;

  // Update active filter button
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.remove("active");
  });
  document
    .querySelector(`[data-filter="${filterType}"]`)
    .classList.add("active");

  // Show/hide level filter dropdown
  const levelFilter = document.getElementById("levelFilter");
  if (filterType === "level") {
    levelFilter.style.display = "block";
  } else {
    levelFilter.style.display = "none";
    // Reset level select
    document.getElementById("levelSelect").value = "all";
  }

  // Re-display leaderboard with new filter
  displayLeaderboard(leaderboardData);
}

// Filter by specific level
function filterByLevel() {
  const selectedLevel = document.getElementById("levelSelect").value;

  if (selectedLevel === "all") {
    displayLeaderboard(leaderboardData);
  } else {
    const filteredData = leaderboardData.filter(
      (entry) => entry.highestLevel >= parseInt(selectedLevel)
    );
    displayLeaderboard(filteredData);
  }
}

// Show player details in modal
function showPlayerDetails(player) {
  const modal = document.getElementById("playerModal");
  const modalPlayerName = document.getElementById("modalPlayerName");
  const modalPlayerDetails = document.getElementById("modalPlayerDetails");

  modalPlayerName.textContent = `${player.username} - Player Stats`;

  // Calculate additional stats with fallbacks for both naming conventions
  const highestLevel = player.highestLevel || player.highest_level || 0;
  const totalScore = player.totalScore || player.total_score || 0;
  const gamesPlayed = player.gamesPlayed || player.games_played || 0;
  const completionPercentage = (highestLevel / 5) * 100;
  const avgScore = gamesPlayed > 0 ? Math.round(totalScore / gamesPlayed) : 0;
  const lastActive =
    player.lastActive || player.last_active || new Date().toISOString();

  modalPlayerDetails.innerHTML = `
        <div style="display: grid; gap: 20px;">
            <div class="stat-row">
                <strong>🏆 Highest Level:</strong> Level ${highestLevel}
            </div>
            <div class="stat-row">
                <strong>⭐ Total Score:</strong> ${totalScore.toLocaleString()}
            </div>
            <div class="stat-row">
                <strong>🎮 Games Played:</strong> ${gamesPlayed}
            </div>
            <div class="stat-row">
                <strong>📊 Average Score:</strong> ${avgScore.toLocaleString()}
            </div>
            <div class="stat-row">
                <strong>📅 Last Played:</strong> ${new Date(
                  lastActive
                ).toLocaleString()}
            </div>
            <div class="stat-row">
                <strong>🎯 Completion:</strong> ${Math.round(
                  completionPercentage
                )}% (${highestLevel}/5 levels)
            </div>
            <div class="completion-bar" style="margin-top: 10px;">
                <div class="completion-fill" style="width: ${completionPercentage}%"></div>
            </div>
        </div>
    `;

  modal.style.display = "flex";
}

// Close player details modal
function closePlayerModal() {
  document.getElementById("playerModal").style.display = "none";
}

// Close modal when clicking outside
window.onclick = function (event) {
  const modal = document.getElementById("playerModal");
  if (event.target === modal) {
    closePlayerModal();
  }
};

// Refresh leaderboard
function refreshLeaderboard() {
  console.log("🔄 Refreshing leaderboard...");
  loadLeaderboard();
}

// Return to levels page
function returnToLevels() {
  window.location.href = "/levels";
}

// Show/hide loading indicator
function showLoading(show) {
  const loadingIndicator = document.getElementById("loadingIndicator");
  loadingIndicator.style.display = show ? "block" : "none";
}

// Hide all state elements
function hideStates() {
  document.getElementById("leaderboardContent").style.display = "none";
  document.getElementById("emptyState").style.display = "none";
  document.getElementById("errorState").style.display = "none";
}

// Show empty state
function showEmptyState() {
  hideStates();
  document.getElementById("emptyState").style.display = "block";
}

// Show error state
function showErrorState() {
  hideStates();
  document.getElementById("errorState").style.display = "block";
}

// Add CSS for stat rows
const style = document.createElement("style");
style.textContent = `
    .stat-row {
        padding: 10px;
        background: rgba(74, 144, 226, 0.1);
        border-radius: 8px;
        border-left: 4px solid #4a90e2;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    
    .stat-row strong {
        color: #d4af37;
    }
`;
document.head.appendChild(style);
