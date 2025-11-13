// Database initialization and management
// This file handles the local storage database for user management

class GameDatabase {
  constructor() {
    this.initializeDatabase();
  }

  initializeDatabase() {
    // Check if database exists, if not create it
    if (!localStorage.getItem("gameUsers")) {
      localStorage.setItem("gameUsers", JSON.stringify([]));
    }

    // Initialize game settings
    if (!localStorage.getItem("gameSettings")) {
      const defaultSettings = {
        version: "1.0.0",
        initialized: new Date().toISOString(),
        totalPlayers: 0,
        gameStatistics: {
          totalGamesPlayed: 0,
          levelsCompleted: 0,
          averageScore: 0,
        },
      };
      localStorage.setItem("gameSettings", JSON.stringify(defaultSettings));
    }
  }

  // User management
  createUser(userData) {
    const users = this.getAllUsers();

    // Check if username or email already exists
    const existingUser = users.find(
      (user) =>
        user.username === userData.username || user.email === userData.email
    );

    if (existingUser) {
      throw new Error("User already exists");
    }

    // Create new user
    const newUser = {
      id: Date.now() + Math.random(), // Simple ID generation
      username: userData.username,
      email: userData.email,
      password: this.hashPassword(userData.password),
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      levelProgress: {
        level1: {
          unlocked: true,
          completed: false,
          difficulty: null,
          bestScore: 0,
        },
        level2: {
          unlocked: false,
          completed: false,
          difficulty: null,
          bestScore: 0,
        },
        level3: {
          unlocked: false,
          completed: false,
          difficulty: null,
          bestScore: 0,
        },
        level4: {
          unlocked: false,
          completed: false,
          difficulty: null,
          bestScore: 0,
        },
        level5: {
          unlocked: false,
          completed: false,
          difficulty: null,
          bestScore: 0,
        },
      },
      totalScore: 0,
      gamesPlayed: 0,
      achievements: [],
      preferences: {
        soundEnabled: true,
        animationsEnabled: true,
        difficulty: "medium",
      },
    };

    users.push(newUser);
    this.saveUsers(users);
    this.updateGameStatistics();

    return newUser;
  }

  authenticateUser(username, password) {
    const users = this.getAllUsers();
    const user = users.find((u) => u.username === username);

    if (user && this.verifyPassword(password, user.password)) {
      // Update last login
      user.lastLogin = new Date().toISOString();
      this.updateUser(user);
      return user;
    }

    return null;
  }

  updateUser(userData) {
    const users = this.getAllUsers();
    const userIndex = users.findIndex((user) => user.id === userData.id);

    if (userIndex !== -1) {
      users[userIndex] = userData;
      this.saveUsers(users);
      return true;
    }

    return false;
  }

  getAllUsers() {
    return JSON.parse(localStorage.getItem("gameUsers") || "[]");
  }

  saveUsers(users) {
    localStorage.setItem("gameUsers", JSON.stringify(users));
  }

  // Simple password hashing (for demo purposes only)
  hashPassword(password) {
    return btoa(password + "GAME_SALT_KEY"); // In production, use proper encryption
  }

  verifyPassword(password, hashedPassword) {
    return this.hashPassword(password) === hashedPassword;
  }

  // Game statistics
  updateGameStatistics() {
    const settings = this.getGameSettings();
    const users = this.getAllUsers();

    settings.totalPlayers = users.length;
    settings.gameStatistics.totalGamesPlayed = users.reduce(
      (total, user) => total + user.gamesPlayed,
      0
    );
    settings.gameStatistics.levelsCompleted = users.reduce((total, user) => {
      return (
        total +
        Object.values(user.levelProgress).filter((level) => level.completed)
          .length
      );
    }, 0);
    settings.gameStatistics.averageScore =
      users.length > 0
        ? users.reduce((total, user) => total + user.totalScore, 0) /
          users.length
        : 0;

    localStorage.setItem("gameSettings", JSON.stringify(settings));
  }

  getGameSettings() {
    return JSON.parse(localStorage.getItem("gameSettings") || "{}");
  }

  // Level progress management
  updateLevelProgress(userId, level, data) {
    const users = this.getAllUsers();
    const user = users.find((u) => u.id === userId);

    if (user) {
      const levelKey = `level${level}`;
      if (user.levelProgress[levelKey]) {
        user.levelProgress[levelKey] = {
          ...user.levelProgress[levelKey],
          ...data,
        };

        // If level completed, unlock next level
        if (data.completed && level < 5) {
          const nextLevelKey = `level${level + 1}`;
          if (user.levelProgress[nextLevelKey]) {
            user.levelProgress[nextLevelKey].unlocked = true;
          }
        }

        this.updateUser(user);
        return true;
      }
    }

    return false;
  }

  // Achievements system
  checkAndAwardAchievements(userId) {
    const user = this.getAllUsers().find((u) => u.id === userId);
    if (!user) return [];

    const newAchievements = [];
    const achievements = [
      {
        id: "first_trial",
        name: "First Trial",
        description: "Complete your first level",
        condition: () =>
          Object.values(user.levelProgress).some((level) => level.completed),
      },
      {
        id: "fearless",
        name: "Fearless Warrior",
        description: "Complete a level on hard difficulty",
        condition: () =>
          Object.values(user.levelProgress).some(
            (level) => level.completed && level.difficulty === "hard"
          ),
      },
      {
        id: "master",
        name: "Dungeon Master",
        description: "Complete all levels",
        condition: () =>
          Object.values(user.levelProgress).every((level) => level.completed),
      },
      {
        id: "high_scorer",
        name: "High Scorer",
        description: "Achieve a total score of 1000+",
        condition: () => user.totalScore >= 1000,
      },
      {
        id: "perfectionist",
        name: "Perfectionist",
        description: "Complete a level without losing health",
        condition: () => false, // This would be tracked during gameplay
      },
    ];

    achievements.forEach((achievement) => {
      if (
        !user.achievements.includes(achievement.id) &&
        achievement.condition()
      ) {
        user.achievements.push(achievement.id);
        newAchievements.push(achievement);
      }
    });

    if (newAchievements.length > 0) {
      this.updateUser(user);
    }

    return newAchievements;
  }

  // Data export/import for backup
  exportUserData(userId) {
    const user = this.getAllUsers().find((u) => u.id === userId);
    if (user) {
      return {
        userData: user,
        exportDate: new Date().toISOString(),
        gameVersion: this.getGameSettings().version,
      };
    }
    return null;
  }

  importUserData(exportData) {
    try {
      const users = this.getAllUsers();
      const existingUserIndex = users.findIndex(
        (u) => u.id === exportData.userData.id
      );

      if (existingUserIndex !== -1) {
        users[existingUserIndex] = exportData.userData;
      } else {
        users.push(exportData.userData);
      }

      this.saveUsers(users);
      return true;
    } catch (error) {
      console.error("Failed to import user data:", error);
      return false;
    }
  }

  // Leaderboard functionality
  getLeaderboard(criteria = "totalScore", limit = 10) {
    const users = this.getAllUsers();

    return users
      .sort((a, b) => b[criteria] - a[criteria])
      .slice(0, limit)
      .map((user) => ({
        username: user.username,
        score: user[criteria],
        gamesPlayed: user.gamesPlayed,
        achievements: user.achievements.length,
      }));
  }

  // Clean up old data
  cleanupOldData(daysOld = 365) {
    const users = this.getAllUsers();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const activeUsers = users.filter((user) => {
      const lastLogin = new Date(user.lastLogin);
      return lastLogin > cutoffDate;
    });

    this.saveUsers(activeUsers);
    return users.length - activeUsers.length; // Return number of cleaned up users
  }
}

// Initialize the database when the script loads
const gameDB = new GameDatabase();

// Export for use in other scripts
if (typeof module !== "undefined" && module.exports) {
  module.exports = GameDatabase;
} else {
  window.GameDatabase = GameDatabase;
  window.gameDB = gameDB;
}
