// Comic Book Style Game Page JavaScript
document.addEventListener("DOMContentLoaded", function () {
  console.log("Comic book game page loaded");

  // Hide loading screen after 2 seconds and show game
  setTimeout(() => {
    const loadingScreen = document.getElementById("loadingScreen");
    const gameContainer = document.getElementById("gameContainer");
    if (loadingScreen) {
      loadingScreen.style.display = "none";
    }
    if (gameContainer) {
      gameContainer.style.display = "flex";
    }
  }, 2000);

  initializeGame();
});

let gameState = {
  level: 1,
  difficulty: "medium",
  playerName: "Adventurer",
  health: 100,
  score: 0,
  maxHealth: 100,
  mana: 100,
  maxMana: 100,
  sceneNumber: 0,
  choicesMade: 0,
  currentScene: null,
  isTyping: false,
  dialogueQueue: [],
  startTime: Date.now(), // Track when the level started
  // Voice narration system
  voiceEnabled: true, // Toggle for terrifying voice narration
  currentAudio: null, // Currently playing audio
  audioQueue: [], // Queue of audio to play
  voiceSynthesis: window.speechSynthesis, // Browser speech API
  currentUtterance: null, // Current speech utterance
  terrifyingVoice: null, // Selected deep voice
  // Background Music System
  textAudio: null, // Background music for dialogue scenes
  combatAudio: null, // Background music for combat
  currentBGM: null, // Currently playing background music
  // Combat state
  combatMode: false,
  currentMonster: null,
  monsterHp: 100,
  monsterMaxHp: 100,
  usedAttacks: [],
  availableAttacks: {},
  recommendationsUsed: 0, // Track how many attack recommendations used in this combat
  spellRecommendationsUsed: 0, // Track how many spell recommendations used in this combat
  // Enhanced combat animation states
  heroState: "idle", // idle, attacking, hit, defending
  monsterState: "idle", // idle, attacking, hit, defeated
  attackInProgress: false,
  hitboxes: [], // Active hitboxes for collision detection
  particles: [], // Active particle effects
  screenShake: 0, // Screen shake intensity
  animationQueue: [], // Queue for chaining animations
  // One Piece-style Haki aura system
  hakiActive: false, // Whether Haki aura is currently active
  hakiLevel: 1, // Intensity level of Haki (1-5)
  auraParticles: [], // Particles for advanced aura effects
  projectiles: [], // Active projectiles for multi-stage attacks
  lightningStrikes: [], // Active lightning strikes from above
  // Advanced Canvas Animation System
  canvas: null,
  ctx: null,
  canvasParticles: [], // Canvas-based particles for epic effects
  slashArcs: [], // Animated slash arcs
  motionBlurs: [], // Motion blur after-images
  impactExplosions: [], // Impact explosion effects
  speedLines: [], // Speed lines for fast attacks
  hitStops: [], // Freeze frame effects
  gameLoopRunning: false,
  lastFrameTime: 0,
  // Spell System
  spells: {
    freeze: {
      name: "Freeze Spell",
      acquired: false,
      used: false,
      description: "Freeze monster for 3 attacks",
      image: "freeze.jpg",
      level: 1,
    },
    heal: {
      name: "Heal Spell",
      acquired: false,
      used: false,
      description: "Restore 30% HP and Mana",
      image: "heal spell.png",
      level: 2,
    },
    protection: {
      name: "Protection Spell",
      acquired: false,
      used: false,
      description: "Block 3 monster attacks",
      image: "protection.png",
      level: 3,
    },
  },
  spellEffects: {
    freezeAttacksLeft: 0,
    protectionAttacksLeft: 0,
  },
};

function initializeGame() {
  console.log("Initializing comic book dungeon master game...");

  // Initialize advanced canvas animation system
  initializeCanvasSystem();

  // Check authentication and load current user
  const userSession = localStorage.getItem("currentUser");
  if (userSession) {
    const currentUser = JSON.parse(userSession);
    gameState.playerName = currentUser.username;
    console.log("Loaded current user:", currentUser.username);
  }

  // Load game settings from localStorage
  const gameSettings = localStorage.getItem("gameSettings");
  if (gameSettings) {
    const settings = JSON.parse(gameSettings);
    gameState.level = settings.level || 1;
    gameState.difficulty = settings.difficulty || "medium";

    // Only use playerName from settings if no current user is found
    if (!userSession) {
      gameState.playerName = settings.playerName || "Adventurer";
    }

    console.log("Loaded game settings:", settings);
  }

  // Reset start time for this level
  gameState.startTime = Date.now();

  // Update UI with game info
  updateGameUI();

  // Update hero image based on current level
  updateHeroImage(gameState.level);

  // Initialize terrifying voice system
  initializeTerrifyingVoice();

  // Initialize background music system
  initializeBackgroundMusic();

  // Initialize spell system
  initializeSpellSystem();

  // Show welcome message
  showWelcomeDialogue();
}

// Initialize Background Music System
function initializeBackgroundMusic() {
  try {
    // Create audio elements for background music
    gameState.textAudio = new Audio("/textaudio.mp3");
    gameState.combatAudio = new Audio("/combactaudio.mp3");

    // Configure text/dialogue background music (very low volume)
    gameState.textAudio.loop = true;
    gameState.textAudio.volume = 0.15; // 15% volume - subtle background

    // Configure combat background music (moderate volume)
    gameState.combatAudio.loop = true;
    gameState.combatAudio.volume = 0.35; // 35% volume - more prominent

    // Preload audio files
    gameState.textAudio.load();
    gameState.combatAudio.load();

    console.log("🎵 Background music system initialized");
    console.log("📝 Text BGM: textaudio.mp3 (volume: 15%)");
    console.log("⚔️ Combat BGM: combactaudio.mp3 (volume: 35%)");
  } catch (error) {
    console.error("❌ Failed to initialize background music:", error);
  }
}

// Play Text/Dialogue Background Music
function playTextMusic() {
  try {
    // Stop combat music if playing
    if (gameState.combatAudio && !gameState.combatAudio.paused) {
      gameState.combatAudio.pause();
      gameState.combatAudio.currentTime = 0;
    }

    // Play text music if not already playing
    if (gameState.textAudio && gameState.textAudio.paused) {
      gameState.textAudio.play().catch((err) => {
        console.warn("Text music autoplay blocked:", err);
      });
      gameState.currentBGM = "text";
      console.log("🎵 Playing text background music (low volume)");
    }
  } catch (error) {
    console.error("Error playing text music:", error);
  }
}

// Play Combat Background Music
function playCombatMusic() {
  try {
    // Stop text music if playing
    if (gameState.textAudio && !gameState.textAudio.paused) {
      gameState.textAudio.pause();
      gameState.textAudio.currentTime = 0;
    }

    // Play combat music if not already playing
    if (gameState.combatAudio && gameState.combatAudio.paused) {
      gameState.combatAudio.play().catch((err) => {
        console.warn("Combat music autoplay blocked:", err);
      });
      gameState.currentBGM = "combat";
      console.log("⚔️ Playing combat background music (moderate volume)");
    }
  } catch (error) {
    console.error("Error playing combat music:", error);
  }
}

// Stop all background music
function stopAllMusic() {
  try {
    if (gameState.textAudio && !gameState.textAudio.paused) {
      gameState.textAudio.pause();
      gameState.textAudio.currentTime = 0;
    }
    if (gameState.combatAudio && !gameState.combatAudio.paused) {
      gameState.combatAudio.pause();
      gameState.combatAudio.currentTime = 0;
    }
    gameState.currentBGM = null;
    console.log("🔇 All background music stopped");
  } catch (error) {
    console.error("Error stopping music:", error);
  }
}

// Initialize Terrifying Voice (Browser Web Speech API)
function initializeTerrifyingVoice() {
  if ("speechSynthesis" in window) {
    // Wait for voices to load
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();

      // Find the deepest male voice available
      let selectedVoice = null;

      // Try to find specific deep voices
      for (const voice of voices) {
        const nameLower = voice.name.toLowerCase();
        if (
          nameLower.includes("david") ||
          (nameLower.includes("male") && nameLower.includes("uk")) ||
          nameLower.includes("daniel") ||
          nameLower.includes("rishi")
        ) {
          selectedVoice = voice;
          console.log(`🎙️ Selected terrifying voice: ${voice.name}`);
          break;
        }
      }

      // Fallback: any male voice
      if (!selectedVoice) {
        for (const voice of voices) {
          if (
            voice.name.toLowerCase().includes("male") ||
            (!voice.name.toLowerCase().includes("female") &&
              !voice.name.toLowerCase().includes("zira"))
          ) {
            selectedVoice = voice;
            console.log(`🎙️ Using voice: ${voice.name}`);
            break;
          }
        }
      }

      gameState.terrifyingVoice = selectedVoice;
    };

    // Load voices immediately
    loadVoices();

    // Also load when voices change (some browsers load async)
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    console.log("✅ Browser speech synthesis initialized");
  } else {
    console.warn("⚠️ Speech synthesis not supported in this browser");
    gameState.voiceEnabled = false;
  }
}

function showWelcomeDialogue() {
  // Start text background music when game begins
  playTextMusic();

  const welcomeDialogue = [
    {
      speaker: "Dungeon Master",
      text: `Greetings, ${gameState.playerName}! I shall be your guide through this mystical realm.`,
      type: "character",
      position: "left",
    },
    {
      speaker: "Narrator",
      text: `The ancient chambers await your presence. Every choice shapes your destiny.`,
      type: "narrative",
      position: "center",
    },
    {
      speaker: "Inner Voice",
      text: `Steel yourself, adventurer. Your journey begins now...`,
      type: "thought",
      position: "right",
    },
  ];

  displayDialogueSequence(welcomeDialogue, () => {
    setTimeout(loadScene, 2000);
  });
}

function displayDialogueSequence(dialogueArray, callback) {
  const dialoguePanels = document.getElementById("dialoguePanels");
  dialoguePanels.innerHTML = "";

  gameState.isTyping = true;

  // Assign vertical positions: top, middle, bottom based on index
  const positions = ["top", "middle", "bottom"];

  // Display each dialogue bubble with staggered animation
  dialogueArray.forEach((dialogue, index) => {
    // Assign position based on index (cycle through top, middle, bottom)
    const verticalPos = positions[index % 3];

    setTimeout(() => {
      createDialogueBubble(
        dialogue,
        verticalPos,
        index === dialogueArray.length - 1 ? callback : null,
        index // Pass index for audio mapping
      );
    }, index * 1500);
  });
}

function createDialogueBubble(
  dialogue,
  verticalPosition,
  callback,
  dialogueIndex
) {
  const dialoguePanels = document.getElementById("dialoguePanels");

  const bubble = document.createElement("div");
  // Add vertical position class (top, middle, bottom) along with horizontal (left, center, right)
  bubble.className = `dialogue-bubble ${dialogue.type} ${dialogue.position} ${verticalPosition}`;

  bubble.innerHTML = `
    <div class="speech-bubble">
      <div class="bubble-content">
        <div class="speaker-name">${dialogue.speaker}</div>
        <div class="dialogue-text" data-full-text="${dialogue.text}"></div>
      </div>
      <div class="bubble-tail"></div>
    </div>
  `;

  // Add entrance animation
  bubble.style.opacity = "0";
  bubble.style.transform = "scale(0.5)";

  dialoguePanels.appendChild(bubble);

  // Animate bubble in with pop effect
  setTimeout(() => {
    bubble.style.transition = "all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55)";
    bubble.style.opacity = "1";
    bubble.style.transform = "scale(1)";

    // Play terrifying voice narration INSTANTLY using browser speech API
    if (gameState.voiceEnabled) {
      speakTerrifyingVoice(dialogue.text);
    }

    // Start typing effect after bubble appears
    setTimeout(() => {
      typeDialogueText(
        bubble.querySelector(".dialogue-text"),
        dialogue.text,
        callback
      );
    }, 400);
  }, 100);
}

// Instant Terrifying Voice using Browser Speech Synthesis API
function speakTerrifyingVoice(text) {
  try {
    // Stop any currently playing speech
    if (gameState.currentUtterance) {
      window.speechSynthesis.cancel();
      gameState.currentUtterance = null;
    }

    // Create new speech utterance
    const utterance = new SpeechSynthesisUtterance(text);

    // Set terrifying voice properties
    if (gameState.terrifyingVoice) {
      utterance.voice = gameState.terrifyingVoice;
    }

    utterance.rate = 0.7; // Slower rate (0.7 = 70% speed) for ominous effect
    utterance.pitch = 0.6; // Lower pitch (0.6 = deep, terrifying)
    utterance.volume = 1.0; // Maximum volume

    // Store reference
    gameState.currentUtterance = utterance;

    // Clear reference when speech ends
    utterance.onend = () => {
      gameState.currentUtterance = null;
    };

    // Speak immediately (no delay!)
    window.speechSynthesis.speak(utterance);

    console.log(`🎙️ Speaking: "${text.substring(0, 50)}..."`);
  } catch (error) {
    console.error("Error with terrifying voice:", error);
  }
}

// Toggle voice narration on/off
function toggleVoiceNarration() {
  gameState.voiceEnabled = !gameState.voiceEnabled;

  const voiceIcon = document.getElementById("voiceIcon");
  const voiceBtn = document.getElementById("voiceToggleBtn");

  if (gameState.voiceEnabled) {
    voiceIcon.textContent = "🔊";
    voiceBtn.style.background = "rgba(34, 139, 34, 0.8)";
    voiceBtn.style.borderColor = "#228b22";
    console.log("✅ Terrifying voice enabled");

    // Test voice
    speakTerrifyingVoice("Voice narration enabled. Prepare yourself...");
  } else {
    voiceIcon.textContent = "🔇";
    voiceBtn.style.background = "rgba(139, 34, 34, 0.8)";
    voiceBtn.style.borderColor = "#8b2222";

    // Stop any playing voice
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    console.log("🔇 Voice disabled");
  }
}

// OLD FUNCTION - Kept for backward compatibility but not used anymore
// Terrifying Voice Playback Function
function playTerrifyingVoice(audioBase64) {
  try {
    // Stop any currently playing audio
    if (gameState.currentAudio) {
      gameState.currentAudio.pause();
      gameState.currentAudio = null;
    }

    // Create audio element from base64
    const audioData = `data:audio/wav;base64,${audioBase64}`;
    const audio = new Audio(audioData);

    // Set volume for terrifying effect
    audio.volume = 0.9;

    // Store reference
    gameState.currentAudio = audio;

    // Play the audio
    audio.play().catch((error) => {
      console.warn("Audio playback failed:", error);
    });

    // Clear reference when done
    audio.onended = () => {
      gameState.currentAudio = null;
    };

    console.log("🎙️ Playing terrifying narration...");
  } catch (error) {
    console.error("Error playing terrifying voice:", error);
  }
}

function typeDialogueText(element, text, callback) {
  element.innerHTML = "";
  let charIndex = 0;

  const typeInterval = setInterval(() => {
    if (charIndex < text.length) {
      element.innerHTML += text.charAt(charIndex);
      charIndex++;

      // Add some randomness to typing speed
      if (Math.random() > 0.8) {
        setTimeout(() => {}, 30);
      }
    } else {
      clearInterval(typeInterval);
      if (callback) {
        gameState.isTyping = false;
        setTimeout(callback, 500);
      }
    }
  }, 40);
}

function updateGameUI() {
  // Update header info
  const currentLevelElement = document.getElementById("currentLevel");
  const currentDifficultyElement = document.getElementById("currentDifficulty");
  const healthFillElement = document.getElementById("healthFill");
  const healthTextElement = document.getElementById("healthText");
  const scoreValueElement = document.getElementById("scoreValue");
  const playerNameElement = document.getElementById("playerName");

  if (currentLevelElement) {
    currentLevelElement.textContent = `Level ${gameState.level}`;
  }

  // Update hero image based on current level
  updateHeroImage(gameState.level);

  // Update spell display
  updateSpellDisplay();

  if (currentDifficultyElement) {
    currentDifficultyElement.textContent =
      gameState.difficulty.charAt(0).toUpperCase() +
      gameState.difficulty.slice(1);
  }

  if (playerNameElement) {
    playerNameElement.textContent = gameState.playerName;
  }

  if (healthFillElement && healthTextElement) {
    const healthPercentage = (gameState.health / gameState.maxHealth) * 100;
    healthFillElement.style.width = healthPercentage + "%";
    healthTextElement.textContent = `${gameState.health}/${gameState.maxHealth}`;

    // Change color based on health
    if (healthPercentage > 60) {
      healthFillElement.style.background =
        "linear-gradient(90deg, #4CAF50, #66BB6A)";
    } else if (healthPercentage > 30) {
      healthFillElement.style.background =
        "linear-gradient(90deg, #FF9800, #FFB74D)";
    } else {
      healthFillElement.style.background =
        "linear-gradient(90deg, #F44336, #EF5350)";
    }
  }

  if (scoreValueElement) {
    scoreValueElement.textContent = gameState.score;
  }
}

async function loadScene() {
  console.log("Loading scene...", gameState.sceneNumber);
  showLoading(true);

  try {
    const response = await fetch("/api/generate-scene", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        level: gameState.level,
        difficulty: gameState.difficulty,
        scene_number: gameState.sceneNumber,
        player_name: gameState.playerName,
        previous_choice: gameState.lastChoice || null,
        enable_voice: false, // Don't request backend audio (using browser speech instead)
      }),
    });

    const data = await response.json();
    console.log("Scene data received:", data);

    if (data.success && data.scene) {
      gameState.currentScene = data.scene;
      displayScene(data.scene);
    } else {
      console.error("Failed to load scene:", data.error);
      displayErrorScene();
    }
  } catch (error) {
    console.error("Error loading scene:", error);
    displayErrorScene();
  } finally {
    showLoading(false);
  }
}
function displayScene(scene) {
  console.log("Displaying scene:", scene);
  console.log("Scene image:", scene.image);

  // Check if this is a combat scene
  if (scene.combat_mode) {
    initiateCombat(scene);
    return;
  }

  // Play text background music for dialogue scenes
  playTextMusic();

  // Update scene background with proper layering
  const sceneBackground = document.getElementById("sceneBackground");
  if (sceneBackground) {
    console.log("Setting scene background...");
    // Display generated image in background layer (z-index: -1)
    if (scene.image && scene.image.startsWith("/static/generated_images/")) {
      console.log("Using generated image:", scene.image);
      sceneBackground.innerHTML = `
        <div class="generated-scene-container">
          <img src="${scene.image}" alt="Generated Scene" class="generated-scene-image" />
          <div class="scene-overlay">
            <div class="scene-title">🎮 AI Generated Scene</div>
          </div>
        </div>
      `;
      sceneBackground.style.display = "block";
    } else {
      console.log("Using fallback image: initial.jpg");
      // Fallback to initial.jpg instead of placeholder text
      sceneBackground.innerHTML = `
        <div class="generated-scene-container">
          <img src="/initial.jpg" alt="Initial Scene" class="generated-scene-image" />
        </div>
      `;
      sceneBackground.style.display = "block";
    }
  }

  // Display dialogue bubbles in LLM text overlay (z-index: 1)
  if (scene.dialogue && scene.dialogue.length > 0) {
    const llmTextOverlay = document.getElementById("llmTextOverlay");
    if (llmTextOverlay) {
      llmTextOverlay.style.display = "block";
    }

    displayDialogueSequence(scene.dialogue, () => {
      // Keep text overlay visible - don't hide it
      // Text should persist until new LLM text is generated
      displayChoices(scene.choices);
    });
  } else {
    // Fallback to old format if no dialogue array
    const llmTextOverlay = document.getElementById("llmTextOverlay");
    if (llmTextOverlay) {
      llmTextOverlay.style.display = "block";
    }

    const fallbackDialogue = [
      {
        speaker: "Narrator",
        text:
          scene.scene_text ||
          scene.scene_description ||
          "The adventure continues...",
        type: "narrative",
        position: "center",
      },
    ];

    displayDialogueSequence(fallbackDialogue, () => {
      // Keep text overlay visible
      displayChoices(scene.choices);
    });
  }
}

function displayChoices(choices) {
  const choicesContainer = document.getElementById("choiceButtons");
  if (!choicesContainer) return;

  choicesContainer.innerHTML = "";

  // Add animation delay for each choice
  choices.forEach((choice, index) => {
    setTimeout(() => {
      const button = document.createElement("button");
      button.className = "comic-choice-btn";
      button.innerHTML = `
        <div class="choice-panel">
          <div class="choice-number">${index + 1}</div>
          <div class="choice-content">
            <div class="choice-text">${choice.text}</div>
            <div class="choice-effects" style="display: none;">
              ${
                choice.health_change !== 0
                  ? `<span class="health-change ${
                      choice.health_change > 0 ? "positive" : "negative"
                    }">⚡ ${choice.health_change > 0 ? "+" : ""}${
                      choice.health_change
                    }</span>`
                  : ""
              }
              <span class="score-change">⭐ +${choice.score_change}</span>
            </div>
          </div>
          <div class="choice-arrow">→</div>
        </div>
      `;

      button.addEventListener("click", () => makeChoice(choice, index));

      // Add hover effects
      button.addEventListener("mouseenter", function () {
        if (!this.disabled) {
          this.style.transform = "translateX(10px) scale(1.02)";
          this.querySelector(".choice-panel").style.background =
            "rgba(255, 215, 0, 0.2)";
        }
      });

      button.addEventListener("mouseleave", function () {
        if (!this.disabled) {
          this.style.transform = "translateX(0) scale(1)";
          this.querySelector(".choice-panel").style.background =
            "rgba(255, 255, 255, 0.1)";
        }
      });

      // Add entrance animation
      button.style.opacity = "0";
      button.style.transform = "translateX(-20px)";

      choicesContainer.appendChild(button);

      // Animate in
      setTimeout(() => {
        button.style.transition = "all 0.5s ease";
        button.style.opacity = "1";
        button.style.transform = "translateX(0)";
      }, 100);
    }, index * 200);
  });
}

function makeChoice(choice, choiceIndex) {
  if (gameState.isTyping) return;

  console.log("Choice made:", choice);

  // Check if this is a combat start action - immediately initiate combat
  if (choice.action === "start_combat") {
    console.log("🔥 Starting combat directly from choice!");

    // Disable all choice buttons
    const choiceButtons = document.querySelectorAll(".comic-choice-btn");
    choiceButtons.forEach((btn, index) => {
      btn.disabled = true;
      btn.style.opacity = "0.5";
      btn.style.cursor = "not-allowed";

      if (index === choiceIndex) {
        btn.querySelector(".choice-panel").style.background =
          "rgba(255, 69, 0, 0.3)";
        btn.querySelector(".choice-panel").style.borderColor = "#FF4500";
        btn.style.transform = "translateX(15px) scale(1.05)";
      }
    });

    // Show combat starting feedback
    showActionFeedback(choice);

    // Start combat immediately using current scene data
    setTimeout(async () => {
      try {
        const response = await fetch("/api/start-combat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ level: gameState.level }),
        });

        const combatData = await response.json();
        if (combatData.success && combatData.monster) {
          // Create combat scene from API data
          const combatScene = {
            combat_mode: true,
            monster: combatData.monster,
            hero_hp: combatData.hero_hp,
            monster_hp: combatData.monster.hp,
            level: combatData.level,
          };

          // Directly initiate combat
          initiateCombat(combatScene);
        } else {
          console.error("Failed to start combat:", combatData);
        }
      } catch (error) {
        console.error("Error starting combat:", error);
      }
    }, 1500);

    return;
  }

  // Regular choice processing for non-combat choices
  const choiceButtons = document.querySelectorAll(".comic-choice-btn");
  choiceButtons.forEach((btn, index) => {
    btn.disabled = true;
    btn.style.opacity = "0.5";
    btn.style.cursor = "not-allowed";

    if (index === choiceIndex) {
      // Highlight selected choice
      btn.querySelector(".choice-panel").style.background =
        "rgba(76, 175, 80, 0.3)";
      btn.querySelector(".choice-panel").style.borderColor = "#4CAF50";
      btn.style.transform = "translateX(15px) scale(1.05)";
    }
  });

  // Show action feedback
  showActionFeedback(choice);

  // Process the choice
  setTimeout(() => {
    processChoice(choice);
  }, 1500);
}

function showActionFeedback(choice) {
  const feedbackContainer = document.getElementById("actionFeedback");
  const feedbackText = feedbackContainer.querySelector(".feedback-text");

  feedbackText.innerHTML = `
    <div class="action-result">
      <div class="action-title">You chose:</div>
      <div class="action-description">"${choice.text}"</div>
    </div>
  `;

  feedbackContainer.style.opacity = "1";
  feedbackContainer.style.transform = "translateY(0)";
}

function processChoice(choice) {
  // Update game state
  const oldHealth = gameState.health;
  const oldScore = gameState.score;

  gameState.health += choice.health_change;
  gameState.score += choice.score_change;
  gameState.choicesMade++;
  gameState.lastChoice = choice.consequence;

  // Ensure health doesn't go below 0 or above max
  gameState.health = Math.max(
    0,
    Math.min(gameState.health, gameState.maxHealth)
  );

  // Update UI with animation
  animateStatChanges(oldHealth, oldScore);

  // Generate consequence dialogue
  setTimeout(() => {
    generateConsequenceDialogue(choice, () => {
      setTimeout(() => {
        if (gameState.health <= 0) {
          showGameOverDialogue();
        } else if (gameState.sceneNumber >= 4) {
          showCompletionDialogue();
        } else {
          gameState.sceneNumber++;
          loadScene();
        }
      }, 2000);
    });
  }, 1000);
}

function generateConsequenceDialogue(choice, callback) {
  const consequences = [
    {
      speaker: "Narrator",
      text: getConsequenceNarration(choice),
      type: "narrative",
      position: "center",
    },
    {
      speaker: "Dungeon Master",
      text: getDungeonMasterResponse(choice),
      type: "character",
      position: "left",
    },
  ];

  displayDialogueSequence(consequences, callback);
}

function getConsequenceNarration(choice) {
  if (choice.health_change > 0) {
    return "Your wise decision restores your vitality and strengthens your resolve.";
  } else if (choice.health_change < 0) {
    return "The choice comes with a price - pain courses through your body.";
  } else {
    return "Your calculated decision advances you forward with caution.";
  }
}

function getDungeonMasterResponse(choice) {
  const responses = {
    positive: [
      "Excellent! Your wisdom serves you well in these ancient halls.",
      "A masterful choice! The spirits smile upon your decision.",
      "Your courage and insight shine brighter than any torch!",
    ],
    neutral: [
      "A reasonable path forward. Every step teaches you something new.",
      "Your caution serves you well in these mysterious chambers.",
      "The journey continues, shaped by your choices.",
    ],
    negative: [
      "A bold choice with harsh consequences. Learn from this trial.",
      "Pain is often the greatest teacher in these ancient halls.",
      "Even in hardship, you grow stronger. Press onward!",
    ],
  };

  let type = "neutral";
  if (choice.health_change > 0 && choice.score_change > 20) {
    type = "positive";
  } else if (choice.health_change < 0) {
    type = "negative";
  }

  return responses[type][Math.floor(Math.random() * responses[type].length)];
}

function animateStatChanges(oldHealth, oldScore) {
  // Animate health change
  if (gameState.health !== oldHealth) {
    const healthChange = gameState.health - oldHealth;
    showFloatingText(
      healthChange > 0 ? `+${healthChange} Health` : `${healthChange} Health`,
      healthChange > 0 ? "#4CAF50" : "#F44336",
      "health"
    );
  }

  // Animate score change
  if (gameState.score !== oldScore) {
    const scoreChange = gameState.score - oldScore;
    showFloatingText(`+${scoreChange} Score`, "#FFD700", "score");
  }

  updateGameUI();
}

function showFloatingText(text, color, type) {
  const container =
    type === "health"
      ? document.querySelector(".health-indicator")
      : document.querySelector(".score-indicator");

  const floatingText = document.createElement("div");
  floatingText.textContent = text;
  floatingText.style.cssText = `
        position: absolute;
        color: ${color};
        font-weight: bold;
        z-index: 1000;
        animation: floatUp 2s ease-out forwards;
        pointer-events: none;
        font-size: 1.2rem;
    `;

  container.appendChild(floatingText);

  setTimeout(() => {
    floatingText.remove();
  }, 2000);
}

function showGameOverDialogue() {
  const gameOverDialogue = [
    {
      speaker: "Narrator",
      text: "Your strength fails... darkness begins to consume your spirit...",
      type: "narrative",
      position: "center",
    },
    {
      speaker: "Dungeon Master",
      text: "Fear not! Even in defeat, you have shown great courage. Rise and try again!",
      type: "character",
      position: "left",
    },
  ];

  displayDialogueSequence(gameOverDialogue, () => {
    setTimeout(showGameOver, 2000);
  });
}

function showCompletionDialogue() {
  const completionDialogue = [
    {
      speaker: "Narrator",
      text: "The final challenge falls before your determination! Victory is yours!",
      type: "narrative",
      position: "center",
    },
    {
      speaker: "Dungeon Master",
      text: "Magnificent! You have proven yourself worthy of the ancient trials!",
      type: "character",
      position: "left",
    },
  ];

  displayDialogueSequence(completionDialogue, () => {
    setTimeout(completeLevel, 2000);
  });
}

// Add CSS for floating animation
const style = document.createElement("style");
style.textContent = `
    @keyframes floatUp {
        0% { transform: translateY(0); opacity: 1; }
        100% { transform: translateY(-60px); opacity: 0; }
    }
`;
document.head.appendChild(style);

function completeLevel() {
  console.log("Level completed!");
  updateUserProgress();
  showLevelComplete();
}

async function showLevelComplete() {
  const modal = document.getElementById("levelCompleteModal");
  const completionMessage = document.getElementById("completionMessage");
  const finalScore = document.getElementById("finalScore");
  const choiceCount = document.getElementById("choiceCount");

  if (finalScore) finalScore.textContent = gameState.score;
  if (choiceCount) choiceCount.textContent = gameState.choicesMade;

  // Update leaderboard
  await updateLeaderboard();

  try {
    const response = await fetch("/api/generate-completion", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        level: gameState.level,
        final_score: gameState.score,
        choices_made: gameState.choicesMade,
      }),
    });

    const data = await response.json();
    if (data.success && completionMessage) {
      completionMessage.textContent = data.completion_text;
    }
  } catch (error) {
    console.error("Error loading completion message:", error);
    if (completionMessage) {
      completionMessage.textContent =
        "Congratulations! You have successfully completed this trial!";
    }
  }

  if (modal) {
    modal.style.display = "flex";
    setTimeout(() => modal.classList.add("show"), 100);
  }
}

function showGameOver() {
  const modal = document.getElementById("gameOverModal");
  const gameOverMessage = document.getElementById("gameOverMessage");

  if (gameOverMessage) {
    gameOverMessage.textContent =
      "Your health has fallen to zero. The ancient trials demand great sacrifice, but your spirit remains unbroken!";
  }

  if (modal) {
    modal.style.display = "flex";
    setTimeout(() => modal.classList.add("show"), 100);
  }
}

function updateUserProgress() {
  // Update level progress (resets on each login)
  const levelProgress = JSON.parse(
    localStorage.getItem("levelProgress") ||
      '{"completedLevels": [], "totalLevels": 5, "currentLevel": 1}'
  );

  // Add current level to completed array if not already there
  if (!levelProgress.completedLevels.includes(gameState.level)) {
    levelProgress.completedLevels.push(gameState.level);
  }

  levelProgress.currentLevel = Math.min(gameState.level + 1, 5);

  localStorage.setItem("levelProgress", JSON.stringify(levelProgress));

  console.log(
    `✅ Progress updated: ${
      levelProgress.completedLevels.length
    }/5 levels completed (Levels: ${levelProgress.completedLevels.join(", ")})`
  );

  // Keep old localStorage system for compatibility
  const users = JSON.parse(localStorage.getItem("gameUsers") || "[]");
  const userIndex = users.findIndex((u) => u.username === gameState.playerName);

  if (userIndex !== -1) {
    if (
      !users[userIndex].gameProgress.completedLevels.includes(gameState.level)
    ) {
      users[userIndex].gameProgress.completedLevels.push(gameState.level);
    }
    users[userIndex].gameProgress.totalScore += gameState.score;

    localStorage.setItem("gameUsers", JSON.stringify(users));
  }
}

function showLoading(show) {
  const loadingOverlay = document.getElementById("loadingOverlay");
  if (loadingOverlay) {
    loadingOverlay.style.display = show ? "flex" : "none";
  }
}

function displayErrorScene() {
  const errorDialogue = [
    {
      speaker: "Narrator",
      text: "The mystical energies are unstable... reality flickers around you...",
      type: "narrative",
      position: "center",
    },
  ];

  displayDialogueSequence(errorDialogue, () => {
    const choicesContainer = document.getElementById("choiceButtons");
    if (choicesContainer) {
      choicesContainer.innerHTML = `
        <button class="comic-choice-btn" onclick="loadScene()">
          <div class="choice-panel">
            <div class="choice-number">1</div>
            <div class="choice-content">
              <div class="choice-text">Channel your energy and try again</div>
            </div>
          </div>
        </button>
        <button class="comic-choice-btn" onclick="returnToLevels()">
          <div class="choice-panel">
            <div class="choice-number">2</div>
            <div class="choice-content">
              <div class="choice-text">Return to the Chamber of Trials</div>
            </div>
          </div>
        </button>
      `;
    }
  });
}

function returnToLevels() {
  // Stop all background music when leaving game
  stopAllMusic();
  window.location.href = "/levels";
}

// OLD Toggle function - REMOVED (duplicate)
// New version is above with better browser speech integration

function proceedToNextLevel() {
  if (gameState.level < 5) {
    localStorage.setItem(
      "gameSettings",
      JSON.stringify({
        level: gameState.level + 1,
        difficulty: gameState.difficulty,
        playerName: gameState.playerName,
      })
    );

    window.location.href = "/levels";
  } else {
    alert("Congratulations! You have conquered all the ancient trials!");
    window.location.href = "/levels";
  }
}

function restartLevel() {
  gameState.health = 100;
  gameState.score = 0;
  gameState.sceneNumber = 0;
  gameState.choicesMade = 0;
  gameState.lastChoice = null;

  const modals = document.querySelectorAll(".modal");
  modals.forEach((modal) => {
    modal.style.display = "none";
    modal.classList.remove("show");
  });

  // Clear feedback
  const feedbackContainer = document.getElementById("actionFeedback");
  feedbackContainer.style.opacity = "0";
  feedbackContainer.style.transform = "translateY(20px)";

  updateGameUI();
  showWelcomeDialogue();
}

// ====== COMBAT SYSTEM FUNCTIONS ======

function initializeSpellSystem() {
  // Reset spells if starting from level 1
  if (gameState.level === 1) {
    resetSpells();
  } else {
    // Award spells for previous levels completed
    for (let i = 1; i < gameState.level; i++) {
      awardSpellSilently(i);
    }
  }

  updateSpellDisplay();
}

function awardSpellSilently(level) {
  // Award spells cumulatively - player keeps spells from previous levels
  if (level >= 1) {
    gameState.spells.freeze.acquired = true; // Level 1+
  }
  if (level >= 2) {
    gameState.spells.heal.acquired = true; // Level 2+
  }
  if (level >= 3) {
    gameState.spells.protection.acquired = true; // Level 3+
  }
}

function updateHeroImage(level) {
  // Update hero image based on level
  const pixelHero = document.querySelector(".pixel-hero");
  if (pixelHero) {
    let heroImage;
    if (level === 1) {
      heroImage = "/hero1.jpg";
    } else if (level === 2) {
      heroImage = "/hero2.jpg";
    } else if (level === 3) {
      heroImage = "/hero3.jpg";
    } else if (level === 4 || level === 5) {
      heroImage = "/hero4.jpg";
    } else {
      heroImage = "/hero1.jpg"; // Default fallback
    }

    pixelHero.style.backgroundImage = `url("${heroImage}")`;
    console.log(`🦸 Hero image updated for Level ${level}: ${heroImage}`);
  }
}

async function initiateCombat(scene) {
  console.log("Initiating combat mode...");

  // Play combat background music
  playCombatMusic();

  // Reset combat state on backend first
  try {
    await fetch("/api/combat/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error resetting combat:", error);
  }

  gameState.combatMode = true;
  gameState.currentMonster = scene.monster;
  gameState.monsterHp = scene.monster.hp;
  gameState.monsterMaxHp = scene.monster.hp;
  gameState.usedAttacks = [];
  gameState.mana = gameState.maxMana; // Reset mana to full
  gameState.recommendationsUsed = 0; // Reset attack recommendation counter
  gameState.spellRecommendationsUsed = 0; // Reset spell recommendation counter

  // HIDE TEXT OVERLAYS DURING COMBAT - Pure combat mode
  const llmTextOverlay = document.getElementById("llmTextOverlay");
  if (llmTextOverlay) {
    llmTextOverlay.style.display = "none";
  }

  // MAKE COMBAT FULLSCREEN - Remove grid layout
  const comicPanelContainer = document.getElementById("storyMode");
  if (comicPanelContainer) {
    comicPanelContainer.classList.add("combat-fullscreen");
  }

  // Update hero image based on current level
  updateHeroImage(gameState.level);

  // Load and display combat arena background based on monster type
  await loadCombatArenaBackground(scene.monster);

  // Show combat characters overlay (stats are now part of the overlay)
  const combatCharacters = document.getElementById("combatCharacters");

  if (combatCharacters) combatCharacters.style.display = "flex";

  // Initialize advanced canvas animation system for epic effects
  setTimeout(() => {
    initializeCombatCanvas();
  }, 100);

  // INTIMIDATING MONSTER ENTRANCE - Release powerful villain Haki immediately
  setTimeout(() => {
    const entranceHakiLevel = Math.min(5, Math.max(2, gameState.level + 1));
    const bossLevel = gameState.level >= 4 ? 5 : entranceHakiLevel;
    releaseMonsterHaki(bossLevel);
    releaseMonsterHaki(bossLevel);

    // Add menacing entrance message
    showCombatMessage(
      `⚡💀 ${scene.monster.name} releases an overwhelming aura of malice! 💀⚡`
    );
  }, 500);

  // Update choices section title and show attack buttons
  const choicesTitle = document.getElementById("choicesTitle");
  const choiceButtons = document.getElementById("choiceButtons");
  const attackButtons = document.getElementById("attackButtons");
  const combatFeedback = document.getElementById("combatFeedback");

  if (choicesTitle) choicesTitle.textContent = "Choose Your Attack";
  if (choiceButtons) choiceButtons.style.display = "none";
  if (attackButtons) attackButtons.style.display = "block";

  // Display combat message in BOTTOM combat feedback area (not overlays)
  if (combatFeedback) {
    combatFeedback.style.display = "block";
    combatFeedback.innerHTML = `
      <div class="combat-message">
        <p><strong>🎯 Combat!</strong> A wild ${scene.monster.name} appears!</p>
        <p>${
          scene.monster.description ||
          `The ${scene.monster.name} blocks your path with menacing intent.`
        }</p>
        <p><em>Choose your attacks wisely. Each can only be used once per level!</em></p>
      </div>
    `;
  }

  // DON'T display dialogue sequence during combat - pure combat mode
  setupCombatInterface();
}

// Load combat arena background based on monster type
async function loadCombatArenaBackground(monster) {
  const combatArenaBackground = document.getElementById(
    "combatArenaBackground"
  );
  if (!combatArenaBackground) return;

  // IMPORTANT: During combat we do NOT call any LLM/image-generation APIs.
  // Use arena background images based on monster type to match the battle environment.
  try {
    // Map monster sprite names to arena images
    const arenaImages = {
      "goblin.png": "goblinarena.jpg",
      "snake.png": "snakearena.jpg",
      "antkingberu.png": "beruarena.jpg",
      "baboys demon.png": "demonarena.jpg",
      "ravanasur.png": "ravanasorarena.jpg",
    };

    const monsterSprite = monster.sprite || "";
    const arenaImage = arenaImages[monsterSprite] || "goblinarena.jpg"; // Default to goblin arena

    console.log(
      `Loading arena background: ${arenaImage} for monster: ${monster.name}`
    );

    combatArenaBackground.innerHTML = `
      <img src="/${arenaImage}" alt="${monster.name} Arena" class="arena-background-image" />
    `;
    combatArenaBackground.style.display = "block";
  } catch (error) {
    console.error("Error setting arena background:", error);
    combatArenaBackground.innerHTML = `
      <div class="default-arena-background">
        <div class="arena-title">⚔️ Battle Arena</div>
      </div>
    `;
    combatArenaBackground.style.display = "block";
  }
}

async function setupCombatInterface() {
  try {
    // ALWAYS reload attacks from backend for each combat (don't reuse old attacks)
    try {
      const response = await fetch("/api/hero/attacks");
      const data = await response.json();

      if (data.success) {
        gameState.availableAttacks = data.attacks;
        console.log(
          "✅ Loaded all attacks from backend:",
          Object.keys(data.attacks)
        );
      }
    } catch (fetchError) {
      console.warn("Backend not available, using fallback attacks");
      // Fallback attacks matching backend (increased by 5%)
      gameState.availableAttacks = {
        fire: { name: "Fire", damage: 42 },
        water: { name: "Water", damage: 37 },
        ice: { name: "Ice", damage: 40 },
        deep_forest: { name: "Deep Forest Emergence", damage: 63 },
        thunder: { name: "Thunder", damage: 44 },
        wind: { name: "Wind", damage: 38 },
      };
    }

    // Generate UI with available attacks
    generateAttackButtons();
    updateCombatUI();

    // Show monster sprite - use repository root images (no LLM calls)
    const monsterSprite = document.getElementById("monsterSprite");
    if (monsterSprite && gameState.currentMonster) {
      const monsterImage = gameState.currentMonster.sprite || "";
      console.log(
        `Displaying monster: ${gameState.currentMonster.name} with image: ${monsterImage}`
      );

      const monsterSrc = monsterImage.includes("/")
        ? monsterImage
        : `/${monsterImage}`;
      monsterSprite.innerHTML = `<img src="${monsterSrc}" alt="${gameState.currentMonster.name}" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.style.backgroundColor='#ff6b6b'; this.alt='Monster Image';">`;
      monsterSprite.className = "monster-sprite";
      monsterSprite.style.display = "block";

      // Ensure monster is visible
      setTimeout(() => {
        const monsterImg = monsterSprite.querySelector(`img`);
        if (monsterImg) {
          // Force visibility
          monsterImg.style.display = "block";
          monsterImg.style.width = "100%";
          monsterImg.style.height = "100%";
          console.log(
            `✅ Monster image loaded: ${gameState.currentMonster.name}`
          );
        }
      }, 100);

      // Update monster HP label with name
      const monsterHpLabel = document.getElementById("monsterHpLabel");
      if (monsterHpLabel) {
        monsterHpLabel.textContent = `${gameState.currentMonster.name} HP`;
      }
    }

    // Show hero sprite with level-based image
    const heroSprite = document.getElementById("heroSprite");
    if (heroSprite) {
      const heroImage = (function () {
        if (gameState.level === 1) return "/hero1.jpg";
        if (gameState.level === 2) return "/hero2.jpg";
        if (gameState.level === 3) return "/hero3.jpg";
        if (gameState.level === 4 || gameState.level === 5) return "/hero4.jpg";
        return "/hero1.jpg";
      })();

      console.log(`Setting up hero with image: ${heroImage}`);
      heroSprite.innerHTML = `<img src="${heroImage}" alt="Hero" style="width: 100%; height: 100%; object-fit: contain;" onerror="this.style.backgroundColor='#4CAF50'; this.alt='Hero';">`;
      heroSprite.className = "hero-sprite";
      heroSprite.style.display = "block";

      setTimeout(() => {
        const heroImg = heroSprite.querySelector(`img`);
        if (heroImg) {
          heroImg.style.display = "block";
          heroImg.style.width = "100%";
          heroImg.style.height = "100%";
          console.log(`Default hero image loaded: ${heroImage}`);
        }
      }, 100);
    }

    // Provide first free AI recommendation
    showCombatMessage(
      "🔮 AI Oracle is ready to assist! Click the AI Oracle button for your first FREE recommendation!"
    );

    showCombatMessage(
      `Combat begins! Face the ${gameState.currentMonster.name}!`
    );
  } catch (error) {
    console.error("Error setting up combat:", error);
    showCombatMessage("Combat system error. Please try again.");
  }
}

function generateAttackButtons() {
  const attacksGrid = document.getElementById("attacksGrid");
  if (!attacksGrid || !gameState.availableAttacks) return;

  attacksGrid.innerHTML = "";

  console.log(
    "🎮 Generating attack buttons. Available attacks:",
    Object.keys(gameState.availableAttacks)
  );

  // Check if any attacks are affordable
  let affordableAttacks = 0;
  let availableAttacks = 0;

  Object.entries(gameState.availableAttacks).forEach(
    ([attackType, attackInfo]) => {
      const isUsed = gameState.usedAttacks.includes(attackType);
      if (!isUsed) {
        availableAttacks++;
        const manaCost = getAttackManaCost(attackType);
        if (gameState.mana >= manaCost) {
          affordableAttacks++;
        }
      }
    }
  );

  // If no affordable attacks and we have available attacks, trigger demon auto-attack
  if (availableAttacks > 0 && affordableAttacks === 0) {
    showCombatMessage("💫 Hero is out of mana! Demon attacks automatically!");
    setTimeout(() => {
      // Trigger demon auto-attack
      triggerDemonAutoAttack();
    }, 2000);
    return;
  }

  // NOTE: AI Recommendation buttons are added to recommendations section
  addRecommendationButtons();

  // Define attack order (always display in this order)
  const attackOrder = [
    "fire",
    "ice",
    "water",
    "wind",
    "thunder",
    "deep_forest",
  ];

  attackOrder.forEach((attackType) => {
    const attackInfo = gameState.availableAttacks[attackType];
    if (!attackInfo) return; // Skip if attack doesn't exist

    const isUsed = gameState.usedAttacks.includes(attackType);
    const manaCost = getAttackManaCost(attackType);
    const canAfford = gameState.mana >= manaCost;

    const attackButton = document.createElement("button");
    attackButton.className = "attack-btn";
    attackButton.disabled = isUsed || !canAfford;
    attackButton.setAttribute("data-attack", attackType);

    attackButton.innerHTML = `
      <div class="attack-icon-large">${getAttackEmoji(attackType)}</div>
      <div class="attack-name-compact">${attackInfo.name.toUpperCase()}</div>
      ${isUsed ? '<div class="attack-used-badge">USED</div>' : ""}
      ${
        !canAfford && !isUsed
          ? '<div class="attack-no-mana-badge">NO MANA</div>'
          : ""
      }
  `;

    if (!isUsed && canAfford) {
      attackButton.onclick = () => performAttack(attackType);
    }

    attacksGrid.appendChild(attackButton);
  });

  // Add spell buttons to separate grid
  addSpellButtons();
}

function addSpellButtons() {
  // Get the spells grid container
  const spellsGrid = document.getElementById("spellsGrid");
  if (!spellsGrid) return;

  spellsGrid.innerHTML = ""; // Clear existing spells

  // Add available spells to combat interface in specific order
  const spellOrder = ["freeze", "heal", "protection"];

  spellOrder.forEach((spellKey) => {
    const spell = gameState.spells[spellKey];
    if (spell.acquired && !spell.used) {
      const spellButton = document.createElement("button");
      spellButton.className = "spell-btn";
      spellButton.onclick = () => useSpell(spellKey);
      spellButton.setAttribute("data-spell", spellKey); // Add data attribute for highlighting

      // Use actual image files for all spells
      const spellIconHtml = `<img src="/${spell.image}" alt="${spell.name}" style="width: 40px; height: 40px; border-radius: 4px; object-fit: contain;">`;

      spellButton.innerHTML = `
        <div class="attack-icon-large">${spellIconHtml}</div>
        <div class="attack-name-compact">${spell.name.toUpperCase()}</div>
        <div class="spell-desc-compact">${spell.description}</div>
      `;

      spellsGrid.appendChild(spellButton);
    }
  });
}

function getAttackEmoji(attackType) {
  // Use actual images for available spells/attacks, fallback to emojis
  const images = {
    // We prefer emoji for the UI (snowflake for ice) instead of using an image file here
    ice: "❄️",
    protection:
      '<img src="/protection.png" style="width: 30px; height: 30px; border-radius: 50%; object-fit: cover;" alt="Protection">',
    heal: '<img src="/heal spell.png" style="width: 30px; height: 30px; border-radius: 50%; object-fit: cover;" alt="Heal">',
  };

  const emojis = {
    sword_slash: "⚔️",
    fire: "🔥",
    fire_strike: "🔥",
    water: "💧",
    ice: "❄️",
    ice_shard: "❄️",
    wind_blade: "🌪️",
    deep_forest: "🌿",
    thunder: "⚡",
    thunder_bolt: "⚡",
    wind: "🌪️",
  };

  // Return image if available, otherwise emoji
  return images[attackType] || emojis[attackType] || "⚔️";
}

function getAttackManaCost(attackType) {
  // Mana costs based on attack power hierarchy (stronger attacks cost more mana)
  const manaCosts = {
    sword_slash: 10, // Weakest - 10 mana
    water: 12,
    wind: 14,
    wind_blade: 14,
    ice: 16,
    ice_shard: 16,
    fire: 18,
    fire_strike: 18,
    thunder: 20,
    thunder_bolt: 20,
    deep_forest: 25, // Strongest - 25 mana
  };
  return manaCosts[attackType] || 15; // Default cost
}

function updateManaUI() {
  const heroManaFill = document.getElementById("heroManaFill");
  const heroManaText = document.getElementById("heroManaText");

  if (heroManaFill && heroManaText) {
    const manaPercent = (gameState.mana / gameState.maxMana) * 100;
    heroManaFill.style.width = `${manaPercent}%`;
    heroManaText.textContent = `${gameState.mana}/${gameState.maxMana}`;

    // Change color based on mana level
    if (manaPercent <= 20) {
      heroManaFill.style.background =
        "linear-gradient(90deg, #ff4500, #dc143c)"; // Red when low
    } else if (manaPercent <= 50) {
      heroManaFill.style.background =
        "linear-gradient(90deg, #ffd700, #ff8c00)"; // Orange when medium
    } else {
      heroManaFill.style.background =
        "linear-gradient(90deg, #1e90ff, #0000cd)"; // Blue when full
    }
  }
}

function addRecommendationButtons() {
  const recommendationsSection = document.getElementById(
    "recommendationsSection"
  );
  if (!recommendationsSection) return;

  recommendationsSection.innerHTML = ""; // Clear existing

  const healthCost = Math.ceil(gameState.maxHealth * 0.015); // 1.5% of max health

  // Add Attack AI button
  const attackAIButton = document.createElement("button");
  attackAIButton.className = "recommendation-btn attack-ai-btn";
  const attackCostText =
    gameState.recommendationsUsed === 0 ? "FREE" : `${healthCost} HP`;
  const canAffordAttack =
    gameState.recommendationsUsed === 0 || gameState.health > healthCost;

  attackAIButton.innerHTML = `
    <div class="recommendation-panel">
      <div class="recommendation-icon">⚔️</div>
      <div class="recommendation-content">
        <div class="recommendation-name">ATTACK AI</div>
        <div class="recommendation-cost">${attackCostText}</div>
      </div>
    </div>
  `;

  attackAIButton.disabled = !canAffordAttack;
  if (!canAffordAttack) {
    attackAIButton.style.opacity = "0.5";
  }
  attackAIButton.onclick = () => getAttackRecommendation();
  recommendationsSection.appendChild(attackAIButton);

  // Add Spell AI button (only if spells are available)
  const availableSpells = Object.values(gameState.spells).filter(
    (spell) => spell.acquired && !spell.used
  );

  if (availableSpells.length > 0) {
    const spellAIButton = document.createElement("button");
    spellAIButton.className = "recommendation-btn spell-ai-btn";
    const spellCostText =
      gameState.spellRecommendationsUsed === 0 ? "FREE" : `${healthCost} HP`;
    const canAffordSpell =
      gameState.spellRecommendationsUsed === 0 || gameState.health > healthCost;

    spellAIButton.innerHTML = `
      <div class="recommendation-panel">
        <div class="recommendation-icon">🔮</div>
        <div class="recommendation-content">
          <div class="recommendation-name">SPELL AI</div>
          <div class="recommendation-cost">${spellCostText}</div>
        </div>
      </div>
    `;

    spellAIButton.disabled = !canAffordSpell;
    if (!canAffordSpell) {
      spellAIButton.style.opacity = "0.5";
    }
    spellAIButton.onclick = () => getSpellRecommendation();
    recommendationsSection.appendChild(spellAIButton);
  }
}

// Function to trigger demon auto-attack when hero is out of mana
function triggerDemonAutoAttack() {
  // Make a request to backend for demon auto-attack
  fetch("/demon_auto_attack", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      level: gameState.level,
      difficulty: gameState.difficulty,
      hero_health: gameState.health,
      monster_hp: gameState.monsterHp,
    }),
  })
    .then((response) => response.json())
    .then((result) => {
      if (result.error) {
        console.error("Demon auto-attack error:", result.error);
        return;
      }

      console.log("Demon auto-attack result:", result);

      // Apply demon attack
      if (result.monster_attack && result.hero_damage_taken > 0) {
        monsterAttack(result.monster_attack, result.hero_damage_taken);
      }

      // Check if game should end
      if (gameState.health <= 0) {
        setTimeout(() => {
          combatGameOver();
        }, 2000);
      } else {
        // Allow hero to continue if they survive
        setTimeout(() => {
          generateAttackButtons();
        }, 3000);
      }
    })
    .catch((error) => {
      console.error("Network error during demon auto-attack:", error);
      // Fallback: apply generic demon damage
      const fallbackDamage = Math.floor(Math.random() * 25) + 15; // 15-40 damage
      gameState.health = Math.max(0, gameState.health - fallbackDamage);
      showCombatMessage(`🔥 Demon strikes! You take ${fallbackDamage} damage!`);
      updateGameUI();
      updateCombatUI();

      if (gameState.health <= 0) {
        setTimeout(() => {
          combatGameOver();
        }, 2000);
      } else {
        setTimeout(() => {
          generateAttackButtons();
        }, 3000);
      }
    });
}

async function performAttack(attackType) {
  if (gameState.attackInProgress) return; // Prevent attack spam

  gameState.attackInProgress = true;
  gameState.heroState = "attacking";

  const attackData = gameState.availableAttacks[attackType];

  // Check mana cost
  const manaCost = getAttackManaCost(attackType);
  if (gameState.mana < manaCost) {
    showCombatMessage(
      `Not enough mana! This attack requires ${manaCost} mana, but you only have ${gameState.mana}.`
    );
    gameState.attackInProgress = false;
    gameState.heroState = "idle";
    return;
  }

  // Disable all attack buttons temporarily
  const attackButtons = document.querySelectorAll(".attack-btn");
  attackButtons.forEach((btn) => (btn.disabled = true));

  // Consume mana
  gameState.mana -= manaCost;

  // Update mana UI
  updateManaUI();

  // Enhanced realistic attack animation sequence
  await playRealisticAttackSequence(attackType);

  try {
    const response = await fetch("/api/combat/attack", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        attack_type: attackType,
        level: gameState.level,
        monster_hp: gameState.monsterHp,
        difficulty: gameState.difficulty,
        hero_mana: gameState.mana,
      }),
    });

    const result = await response.json();

    if (result.success) {
      // Show attack result message with details
      const attackName = attackData.name || attackType;
      const damageDealt = result.hero_damage || 0;
      const criticalHit = result.is_weakness
        ? " <strong style='color: #ff4500;'>CRITICAL!</strong>"
        : "";

      showCombatMessage(
        `⚔️ <strong>${attackName}</strong> used! Dealt <strong style='color: #ffd700;'>${damageDealt} damage</strong>${criticalHit} to ${gameState.currentMonster.name}`
      );

      // Update monster HP
      gameState.monsterHp = result.monster_hp;

      // Trigger realistic hit effects with collision detection
      await playHitEffects(result.hero_damage, result.is_weakness);

      // Update combat UI
      updateCombatUI();

      // Mark attack as used
      gameState.usedAttacks.push(attackType);
      gameState.availableAttacks[attackType].available = false;

      // Check if monster is defeated
      if (gameState.monsterHp <= 0) {
        gameState.monsterState = "defeated";
        setTimeout(() => {
          monsterDefeated();
        }, 1000);
      } else {
        // Monster counter-attack
        setTimeout(async () => {
          await playMonsterCounterAttack(
            result.monster_attack,
            result.hero_damage_taken
          );

          setTimeout(() => {
            gameState.attackInProgress = false;
            gameState.heroState = "idle";
            generateAttackButtons();
          }, 1000);
        }, 1500);
      }
    } else {
      showCombatMessage(`Error: ${result.error}`);
      gameState.attackInProgress = false;
      gameState.heroState = "idle";
      generateAttackButtons();
    }
  } catch (error) {
    console.error("Error performing attack:", error);
    showCombatMessage("Attack failed! Try again.");
    gameState.attackInProgress = false;
    gameState.heroState = "idle";
    generateAttackButtons();
  }
}

// === REALISTIC ATTACK SYSTEM ===

// Enhanced attack animation with One Piece-style canvas effects
async function playRealisticAttackSequence(attackType) {
  const heroSprite = document.getElementById("heroSprite");
  const combatCharacters = document.getElementById("combatCharacters");

  // Initialize canvas if not already done
  if (!gameState.canvas) {
    initializeCombatCanvas();
  }

  // Release Hero Haki aura based on level (higher levels = more intense aura)
  const heroHakiLevel = Math.min(5, Math.max(1, gameState.level));
  releaseHaki(heroHakiLevel);

  // Get character positions for canvas effects
  const heroRect = heroSprite.getBoundingClientRect();
  const monsterSprite = document.getElementById("monsterSprite");
  const monsterRect = monsterSprite.getBoundingClientRect();
  const arenaRect = combatCharacters.getBoundingClientRect();

  const heroX = heroRect.left - arenaRect.left + heroRect.width / 2;
  const heroY = heroRect.top - arenaRect.top + heroRect.height / 2;
  const monsterX = monsterRect.left - arenaRect.left + monsterRect.width / 2;
  const monsterY = monsterRect.top - arenaRect.top + monsterRect.height / 2;

  // Phase 1: Hero preparation (wind-up) with Haki burst
  heroSprite.style.animation = `heroWindUp-${attackType} 0.3s ease-in`;

  // Epic Haki burst during wind-up
  createHakiBurst(heroX, heroY, heroHakiLevel);

  await sleep(300);

  // Phase 2: Attack execution with advanced effects
  heroSprite.style.animation = `heroAttackCast-${attackType} 0.4s ease-out`;

  // Motion blur for incredible speed
  createMotionBlur("heroSprite", { x: 1, y: 0 });

  // Speed lines to show fast movement
  createSpeedLines({ x: 1, y: 0 }, heroHakiLevel);

  // Create and deploy hitbox for collision detection
  const hitbox = createAttackHitbox(attackType);
  gameState.hitboxes.push(hitbox);

  // Show projectile/attack visual
  showEnhancedAttackVisual(attackType);

  // Divine Departure-style slash arc
  setTimeout(() => {
    createSlashArc(heroX, heroY, monsterX, monsterY, attackType);
  }, 100);

  await sleep(400);

  // Phase 3: Impact and recovery
  setTimeout(() => {
    // Epic impact explosion
    createImpactExplosion(monsterX, monsterY, attackType);

    // Hit-stop for powerful impact
    createHitStop(150);
  }, 100);

  // Phase 4: Recovery
  heroSprite.style.animation = `heroRecovery 0.3s ease-out`;
  await sleep(300);

  // Remove hitbox
  removeHitbox(hitbox);
}

// Create attack hitbox for collision detection
function createAttackHitbox(attackType) {
  const heroSprite = document.getElementById("heroSprite");
  const combatCharacters = document.getElementById("combatCharacters");

  const hitbox = document.createElement("div");
  hitbox.className = `attack-hitbox ${attackType}`;
  hitbox.style.cssText = `
    position: absolute;
    width: 60px;
    height: 40px;
    background: rgba(255, 0, 0, 0.3);
    border: 2px solid #ff0000;
    z-index: 200;
    pointer-events: none;
    border-radius: 10px;
    animation: hitboxPulse 0.4s ease-out;
    display: none; /* Hidden by default - for debugging set to block */
  `;

  // Position hitbox in front of hero
  const heroRect = heroSprite.getBoundingClientRect();
  const arenaRect = combatCharacters.getBoundingClientRect();

  hitbox.style.left = heroRect.right - arenaRect.left + 10 + "px";
  hitbox.style.top =
    heroRect.top - arenaRect.top + heroRect.height / 2 - 20 + "px";

  combatCharacters.appendChild(hitbox);

  // Check collision with monster
  setTimeout(() => checkHitboxCollision(hitbox, attackType), 50);

  return hitbox;
}

// Enhanced visual effects for different attack types
function showEnhancedAttackVisual(attackType) {
  const heroSprite = document.getElementById("heroSprite");
  const monsterSprite = document.getElementById("monsterSprite");
  const combatCharacters = document.getElementById("combatCharacters");

  // Create multiple visual elements for realistic effect
  const projectile = document.createElement("div");
  projectile.className = `enhanced-attack-projectile ${attackType}`;

  // Attack-specific visuals
  switch (attackType) {
    case "fire":
    case "fire_strike":
      projectile.innerHTML = "🔥💥🔥";
      projectile.style.filter = "drop-shadow(0 0 15px #ff4500)";
      createFireTrail(projectile);
      break;
    case "water":
      projectile.innerHTML = "💧🌊💧";
      projectile.style.filter = "drop-shadow(0 0 15px #1e90ff)";
      break;
    case "ice":
    case "ice_shard":
      projectile.innerHTML = "❄️💎❄️";
      projectile.style.filter = "drop-shadow(0 0 15px #87ceeb)";
      createIceShards(combatCharacters);
      break;
    case "thunder":
    case "thunder_bolt":
      projectile.innerHTML = "⚡️💥⚡️";
      projectile.style.filter = "drop-shadow(0 0 20px #ffd700)";
      createLightningEffect(combatCharacters);
      break;
    case "wind":
    case "wind_blade":
      projectile.innerHTML = "🌪️💨🌪️";
      projectile.style.filter = "drop-shadow(0 0 10px #87ceeb)";
      createWindSlash(combatCharacters);
      break;
    case "deep_forest":
      projectile.innerHTML = "🌿🌳🌿";
      projectile.style.filter = "drop-shadow(0 0 15px #228b22)";
      createNatureVines(combatCharacters);
      break;
    default:
      projectile.innerHTML = "⚔️💥⚔️";
      break;
  }

  // Position and animate projectile
  const heroRect = heroSprite.getBoundingClientRect();
  const monsterRect = monsterSprite.getBoundingClientRect();
  const arenaRect = combatCharacters.getBoundingClientRect();

  const startX = heroRect.right - arenaRect.left;
  const startY = heroRect.top - arenaRect.top + heroRect.height / 2;
  const endX = monsterRect.left - arenaRect.left - 20;
  const endY = monsterRect.top - arenaRect.top + monsterRect.height / 2;

  projectile.style.cssText += `
    position: absolute;
    left: ${startX}px;
    top: ${startY}px;
    font-size: 2rem;
    z-index: 150;
    pointer-events: none;
    transition: all 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94);
    transform-origin: center;
  `;

  combatCharacters.appendChild(projectile);

  // Animate to target
  setTimeout(() => {
    projectile.style.left = endX + "px";
    projectile.style.top = endY + "px";
    projectile.style.transform = "scale(1.5) rotate(720deg)";
  }, 100);

  // Remove after animation
  setTimeout(() => {
    projectile.remove();
  }, 800);
}

// Check hitbox collision with monster
function checkHitboxCollision(hitbox, attackType) {
  const monsterSprite = document.getElementById("monsterSprite");

  if (!hitbox || !monsterSprite) return false;

  const hitboxRect = hitbox.getBoundingClientRect();
  const monsterRect = monsterSprite.getBoundingClientRect();

  // Simple AABB collision detection
  const collision = !(
    hitboxRect.right < monsterRect.left ||
    hitboxRect.left > monsterRect.right ||
    hitboxRect.bottom < monsterRect.top ||
    hitboxRect.top > monsterRect.bottom
  );

  if (collision) {
    console.log(`Hit detected! ${attackType} connected with monster`);
    createCollisionFlash();
    gameState.monsterState = "hit";
  }

  return collision;
}

// Create collision flash effect
function createCollisionFlash() {
  const monsterSprite = document.getElementById("monsterSprite");

  // Flash effect
  monsterSprite.style.filter = "brightness(300%) saturate(200%)";
  setTimeout(() => {
    monsterSprite.style.filter = "brightness(100%) saturate(100%)";
  }, 150);
}

// Enhanced hit effects with realistic feedback
async function playHitEffects(damage, isWeakness) {
  const monsterSprite = document.getElementById("monsterSprite");

  // Screen shake effect
  triggerScreenShake(isWeakness ? 8 : 5);

  // Monster hit reaction
  gameState.monsterState = "hit";
  monsterSprite.style.animation = isWeakness
    ? "monsterCriticalHit 0.8s ease-out"
    : "monsterHit 0.6s ease-out";

  // Impact particles
  createImpactParticles(damage, isWeakness);

  // Damage number with enhanced styling
  setTimeout(() => {
    showEnhancedDamageNumber(damage, "monster", isWeakness);
  }, 200);

  await sleep(600);

  // Reset monster state
  gameState.monsterState = "idle";
  monsterSprite.style.animation = "monsterIdle 2s ease-in-out infinite";
}

// Enhanced damage numbers with particle effects
function showEnhancedDamageNumber(damage, target, isCritical = false) {
  const combatEffects = document.getElementById("combatEffects");
  const targetSprite = document.getElementById(
    target === "monster" ? "monsterSprite" : "heroSprite"
  );

  const damageElement = document.createElement("div");
  damageElement.className = `enhanced-damage-number damage-${target}`;

  if (isCritical) {
    damageElement.innerHTML = `
      <div class="critical-hit">CRITICAL!</div>
      <div class="damage-value">-${damage}</div>
    `;
    damageElement.classList.add("damage-critical");
  } else {
    damageElement.innerHTML = `<div class="damage-value">-${damage}</div>`;
  }

  // Position relative to target
  const targetRect = targetSprite.getBoundingClientRect();
  const effectsRect = combatEffects.getBoundingClientRect();

  damageElement.style.cssText = `
    position: absolute;
    left: ${targetRect.left - effectsRect.left + targetRect.width / 2}px;
    top: ${targetRect.top - effectsRect.top}px;
    z-index: 200;
    pointer-events: none;
    font-weight: bold;
    font-size: ${isCritical ? "2.5rem" : "1.8rem"};
    color: ${isCritical ? "#ff0000" : "#ffff00"};
    text-shadow: 2px 2px 4px rgba(0,0,0,0.8);
    animation: ${
      isCritical ? "criticalDamageFloat" : "damageFloat"
    } 2s ease-out forwards;
    transform-origin: center;
  `;

  combatEffects.appendChild(damageElement);

  // Remove after animation
  setTimeout(() => {
    damageElement.remove();
  }, 2000);
}

// Screen shake effect for impact
function triggerScreenShake(intensity = 5) {
  const combatCharacters = document.getElementById("combatCharacters");
  gameState.screenShake = intensity;

  let shakeCount = 0;
  const maxShakes = 8;

  const shakeInterval = setInterval(() => {
    if (shakeCount >= maxShakes) {
      clearInterval(shakeInterval);
      combatCharacters.style.transform = "translateX(0) translateY(0)";
      gameState.screenShake = 0;
      return;
    }

    const shakeX = (Math.random() - 0.5) * intensity;
    const shakeY = (Math.random() - 0.5) * intensity;
    combatCharacters.style.transform = `translateX(${shakeX}px) translateY(${shakeY}px)`;

    shakeCount++;
  }, 50);
}

// Create impact particles
function createImpactParticles(damage, isCritical) {
  const combatCharacters = document.getElementById("combatCharacters");
  const monsterSprite = document.getElementById("monsterSprite");

  const particleCount = isCritical ? 12 : 8;
  const monsterRect = monsterSprite.getBoundingClientRect();
  const arenaRect = combatCharacters.getBoundingClientRect();

  for (let i = 0; i < particleCount; i++) {
    const particle = document.createElement("div");
    particle.className = "impact-particle";

    const centerX = monsterRect.left - arenaRect.left + monsterRect.width / 2;
    const centerY = monsterRect.top - arenaRect.top + monsterRect.height / 2;

    particle.style.cssText = `
      position: absolute;
      left: ${centerX}px;
      top: ${centerY}px;
      width: ${isCritical ? "6px" : "4px"};
      height: ${isCritical ? "6px" : "4px"};
      background: ${isCritical ? "#ff0000" : "#ffaa00"};
      border-radius: 50%;
      z-index: 180;
      pointer-events: none;
      box-shadow: 0 0 10px currentColor;
    `;

    combatCharacters.appendChild(particle);

    // Animate particle outward
    const angle = (i / particleCount) * Math.PI * 2;
    const distance = isCritical ? 80 : 50;
    const duration = 800;

    setTimeout(() => {
      particle.style.transition = `all ${duration}ms ease-out`;
      particle.style.transform = `translate(${Math.cos(angle) * distance}px, ${
        Math.sin(angle) * distance
      }px)`;
      particle.style.opacity = "0";
      particle.style.transform += " scale(0)";
    }, 50);

    // Remove particle
    setTimeout(() => {
      particle.remove();
    }, duration + 100);
  }
}

// Monster counter-attack with realistic effects
async function playMonsterCounterAttack(monsterAttack, damage) {
  if (!monsterAttack || gameState.monsterHp <= 0) return;

  // Check if monster is frozen
  if (gameState.spellEffects.freezeAttacksLeft > 0) {
    gameState.spellEffects.freezeAttacksLeft--;
    showCombatMessage(
      `🧊 Monster is frozen! Attacks remaining: ${gameState.spellEffects.freezeAttacksLeft}`
    );

    // Show freeze effect but monster doesn't attack
    const monsterSprite = document.getElementById("monsterSprite");
    monsterSprite.style.filter = "hue-rotate(200deg) brightness(0.7)";

    setTimeout(() => {
      monsterSprite.style.filter = "";
      if (gameState.spellEffects.freezeAttacksLeft === 0) {
        showCombatMessage("🔥 Monster is no longer frozen!");
      }
    }, 1000);

    return;
  }

  gameState.monsterState = "attacking";
  const monsterSprite = document.getElementById("monsterSprite");

  // Monster wind-up
  monsterSprite.style.animation = "monsterWindUp 0.4s ease-in";
  await sleep(400);

  // Monster attack execution
  monsterSprite.style.animation = "monsterAttackCast 0.6s ease-out";
  showMonsterAttackAnimation(monsterAttack);

  await sleep(600);

  // Check protection spell
  let actualDamage = damage;
  if (gameState.spellEffects.protectionAttacksLeft > 0) {
    gameState.spellEffects.protectionAttacksLeft--;
    actualDamage = 0;
    showCombatMessage(
      `🛡️ Attack blocked by protection! Blocks remaining: ${gameState.spellEffects.protectionAttacksLeft}`
    );

    if (gameState.spellEffects.protectionAttacksLeft === 0) {
      setTimeout(() => {
        showCombatMessage("⚠️ Protection spell expired!");
      }, 1500);
    }
  }

  // Apply damage to hero with effects
  if (actualDamage > 0) {
    // Show monster attack result message
    const attackName = monsterAttack.name || "Unknown Attack";
    showCombatMessage(
      `💢 ${gameState.currentMonster.name} uses <strong style='color: #ff4500;'>${attackName}</strong>! You take <strong style='color: #ff6b6b;'>${actualDamage} damage</strong>`
    );

    gameState.heroState = "hit";
    await playHeroHitEffects(actualDamage);

    const oldHealth = gameState.health;
    gameState.health = Math.max(0, gameState.health - actualDamage);
    console.log(
      `Hero health: ${gameState.health} (was ${oldHealth}, took ${actualDamage} damage)`
    );

    updateGameUI();
    updateCombatUI();

    if (gameState.health <= 0) {
      setTimeout(() => {
        combatGameOver();
      }, 1000);
      return;
    }
  } else if (gameState.spellEffects.protectionAttacksLeft >= 0) {
    // Show protection effect
    const heroSprite = document.getElementById("heroSprite");
    heroSprite.style.boxShadow = "0 0 20px #4CAF50";
    setTimeout(() => {
      heroSprite.style.boxShadow = "";
    }, 1000);
  }

  // Reset states
  gameState.heroState = "idle";
  gameState.monsterState = "idle";
  monsterSprite.style.animation = "monsterIdle 2s ease-in-out infinite";
}

// Hero hit effects
async function playHeroHitEffects(damage) {
  const heroSprite = document.getElementById("heroSprite");

  triggerScreenShake(6);
  heroSprite.style.animation = "heroHit 0.7s ease-out";

  // Hero damage number
  setTimeout(() => {
    showEnhancedDamageNumber(damage, "hero", false);
  }, 200);

  await sleep(700);

  heroSprite.style.animation = "heroIdle 3s ease-in-out infinite";
}

// === SPECIAL ATTACK EFFECTS ===

// Fire trail effect
function createFireTrail(projectile) {
  const trail = document.createElement("div");
  trail.className = "fire-trail";
  trail.style.cssText = `
    position: absolute;
    width: 40px;
    height: 8px;
    background: linear-gradient(90deg, #ff4500, #ff6347, transparent);
    border-radius: 4px;
    z-index: 140;
    pointer-events: none;
    animation: fireTrailFade 0.8s ease-out;
  `;

  projectile.appendChild(trail);
}

// Ice shards effect
function createIceShards(combatCharacters) {
  for (let i = 0; i < 6; i++) {
    const shard = document.createElement("div");
    shard.innerHTML = "❄️";
    shard.style.cssText = `
      position: absolute;
      font-size: 1.5rem;
      z-index: 140;
      pointer-events: none;
      filter: drop-shadow(0 0 8px #87ceeb);
      animation: iceShardFloat 1.2s ease-out;
    `;

    // Random positioning around monster
    const monsterSprite = document.getElementById("monsterSprite");
    const monsterRect = monsterSprite.getBoundingClientRect();
    const arenaRect = combatCharacters.getBoundingClientRect();

    const randomX =
      monsterRect.left - arenaRect.left + Math.random() * 100 - 50;
    const randomY = monsterRect.top - arenaRect.top + Math.random() * 100 - 50;

    shard.style.left = randomX + "px";
    shard.style.top = randomY + "px";

    combatCharacters.appendChild(shard);

    setTimeout(() => shard.remove(), 1200);
  }
}

// Lightning effect
function createLightningEffect(combatCharacters) {
  const lightning = document.createElement("div");
  lightning.className = "lightning-bolt";
  lightning.style.cssText = `
    position: absolute;
    width: 4px;
    height: 150px;
    background: linear-gradient(180deg, #fff, #ffd700, #fff);
    z-index: 160;
    pointer-events: none;
    animation: lightningStrike 0.3s ease-in-out;
    box-shadow: 0 0 20px #ffd700;
  `;

  const monsterSprite = document.getElementById("monsterSprite");
  const monsterRect = monsterSprite.getBoundingClientRect();
  const arenaRect = combatCharacters.getBoundingClientRect();

  lightning.style.left =
    monsterRect.left - arenaRect.left + monsterRect.width / 2 + "px";
  lightning.style.top = monsterRect.top - arenaRect.top - 100 + "px";

  combatCharacters.appendChild(lightning);

  // Flash the entire combat area
  combatCharacters.style.backgroundColor = "rgba(255, 255, 0, 0.3)";
  setTimeout(() => {
    combatCharacters.style.backgroundColor = "transparent";
  }, 150);

  setTimeout(() => lightning.remove(), 300);
}

// Wind slash effect
function createWindSlash(combatCharacters) {
  for (let i = 0; i < 4; i++) {
    const slash = document.createElement("div");
    slash.style.cssText = `
      position: absolute;
      width: 60px;
      height: 4px;
      background: linear-gradient(90deg, transparent, #87ceeb, transparent);
      z-index: 140;
      pointer-events: none;
      animation: windSlash 0.5s ease-out;
      transform-origin: left center;
    `;

    const monsterSprite = document.getElementById("monsterSprite");
    const monsterRect = monsterSprite.getBoundingClientRect();
    const arenaRect = combatCharacters.getBoundingClientRect();

    slash.style.left = monsterRect.left - arenaRect.left - 30 + "px";
    slash.style.top = monsterRect.top - arenaRect.top + i * 15 + 20 + "px";
    slash.style.transform = `rotate(${15 + i * 5}deg)`;

    combatCharacters.appendChild(slash);

    setTimeout(() => slash.remove(), 500);
  }
}

// Nature vines effect
function createNatureVines(combatCharacters) {
  for (let i = 0; i < 3; i++) {
    const vine = document.createElement("div");
    vine.innerHTML = "🌿";
    vine.style.cssText = `
      position: absolute;
      font-size: 2rem;
      z-index: 140;
      pointer-events: none;
      filter: drop-shadow(0 0 10px #228b22);
      animation: vineGrow 1s ease-out;
    `;

    const monsterSprite = document.getElementById("monsterSprite");
    const monsterRect = monsterSprite.getBoundingClientRect();
    const arenaRect = combatCharacters.getBoundingClientRect();

    vine.style.left = monsterRect.left - arenaRect.left + i * 20 + "px";
    vine.style.top = monsterRect.bottom - arenaRect.top + "px";

    combatCharacters.appendChild(vine);

    setTimeout(() => vine.remove(), 1000);
  }
}

// Helper function for delays
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Remove hitbox
function removeHitbox(hitbox) {
  if (hitbox && hitbox.parentNode) {
    hitbox.remove();
  }
  gameState.hitboxes = gameState.hitboxes.filter((h) => h !== hitbox);
}

function showAttackAnimation(attackType) {
  const heroSprite = document.getElementById("heroSprite");
  const monsterSprite = document.getElementById("monsterSprite");

  // Create projectile element
  const projectile = document.createElement("div");
  projectile.className = `attack-projectile ${attackType}`;
  projectile.innerHTML = getAttackProjectile(attackType);

  // Position projectile at hero location
  const combatCharacters = document.getElementById("combatCharacters");
  combatCharacters.appendChild(projectile);

  // Calculate projectile path
  const heroRect = heroSprite.getBoundingClientRect();
  const monsterRect = monsterSprite.getBoundingClientRect();
  const arenaRect = combatCharacters.getBoundingClientRect();

  const startX = heroRect.left - arenaRect.left + heroRect.width;
  const startY = heroRect.top - arenaRect.top + heroRect.height / 2;
  const endX = monsterRect.left - arenaRect.left;
  const endY = monsterRect.top - arenaRect.top + monsterRect.height / 2;

  // Set initial position
  projectile.style.left = startX + "px";
  projectile.style.top = startY + "px";

  // Hero attack animation
  heroSprite.style.animation = "heroAttackCast 0.8s ease-out";

  // Animate projectile
  setTimeout(() => {
    projectile.style.transform = `translate(${endX - startX}px, ${
      endY - startY
    }px)`;
    projectile.style.transition = "transform 0.6s ease-out";
  }, 200);

  // Impact animation
  setTimeout(() => {
    createImpactEffect(endX, endY, attackType);
    monsterSprite.style.animation = "monsterHit 0.4s ease-out";
    projectile.remove();
  }, 800);

  // Reset animations
  setTimeout(() => {
    heroSprite.style.animation = "";
    monsterSprite.style.animation = "";
  }, 1200);
}

function getAttackProjectile(attackType) {
  const projectiles = {
    fire: "🔥",
    water: "💧",
    ice: "❄️",
    deep_forest: "🌿",
    thunder: "⚡",
    wind: "🌪️",
  };
  return projectiles[attackType] || "✨";
}

function createImpactEffect(x, y, attackType) {
  const impact = document.createElement("div");
  impact.className = `impact-effect ${attackType}`;
  impact.innerHTML = getImpactEffect(attackType);
  impact.style.left = x + "px";
  impact.style.top = y + "px";

  const combatCharacters = document.getElementById("combatCharacters");
  combatCharacters.appendChild(impact);

  // Remove after animation
  setTimeout(() => {
    impact.remove();
  }, 1000);
}

function getImpactEffect(attackType) {
  const impacts = {
    fire: "💥🔥💥",
    water: "💦💧💦",
    ice: "❄️💎❄️",
    deep_forest: "🌿🍃🌿",
    thunder: "⚡💥⚡",
    wind: "🌪️💨🌪️",
  };
  return impacts[attackType] || "✨💫✨";
}

function showMonsterAttackAnimation(monsterAttack) {
  const heroSprite = document.getElementById("heroSprite");
  const monsterSprite = document.getElementById("monsterSprite");
  const combatCharacters = document.getElementById("combatCharacters");

  if (!heroSprite || !monsterSprite || !combatCharacters) {
    console.error("Missing combat UI elements");
    return;
  }

  // Initialize canvas if not already done
  if (!gameState.canvas) {
    initializeCombatCanvas();
  }

  // Release intimidating villain Haki - monsters are always more powerful than heroes
  // Monster Haki level is always +1 higher than hero level (minimum 2, maximum 5)
  const baseMonsterLevel = Math.min(5, Math.max(2, gameState.level + 1));

  // Boss monsters (higher levels) get even more intimidating Haki
  const finalMonsterHakiLevel = gameState.level >= 4 ? 5 : baseMonsterLevel;

  releaseMonsterHaki(finalMonsterHakiLevel);

  // Calculate positions
  const heroRect = heroSprite.getBoundingClientRect();
  const monsterRect = monsterSprite.getBoundingClientRect();
  const arenaRect = combatCharacters.getBoundingClientRect();

  const startX = monsterRect.left - arenaRect.left + monsterRect.width / 2;
  const startY = monsterRect.top - arenaRect.top + monsterRect.height / 2;
  const endX = heroRect.left - arenaRect.left + heroRect.width / 2;
  const endY = heroRect.top - arenaRect.top + heroRect.height / 2;

  // Intimidating villain Haki burst (more powerful than hero)
  createHakiBurst(startX, startY, finalMonsterHakiLevel, true);

  // Monster attack animation with enhanced effects
  monsterSprite.style.animation = "monsterAttackCast 0.8s ease-out";

  // Villain motion blur (more menacing)
  createMotionBlur("monsterSprite", { x: -1, y: 0 });

  // Intimidating speed lines
  createSpeedLines({ x: -1, y: 0 }, finalMonsterHakiLevel);

  // Create projectile that will travel to hero
  setTimeout(() => {
    const projectile = createThunderProjectile(
      startX,
      startY,
      endX,
      endY,
      monsterAttack.name
    );

    // Villain slash arc (more menacing than hero attacks)
    setTimeout(() => {
      createSlashArc(startX, startY, endX, endY, monsterAttack.name, true);
    }, 100);

    // Start projectile animation loop specifically for this attack
    const animateProjectile = () => {
      // Calculate direction towards hero
      const dx = endX - projectile.x;
      const dy = endY - projectile.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance > 15 && projectile.active) {
        // Move projectile
        projectile.x += (dx / distance) * projectile.speed;
        projectile.y += (dy / distance) * projectile.speed;

        // Update DOM position
        projectile.element.style.left = projectile.x + "px";
        projectile.element.style.top = projectile.y + "px";

        // Continue animation
        requestAnimationFrame(animateProjectile);
      } else if (projectile.active) {
        // Hit target! Trigger lightning strike from above
        triggerLightningStrike(endX, endY, monsterAttack.name);

        // Epic villain impact explosion (more powerful than hero)
        setTimeout(() => {
          createImpactExplosion(endX, endY, monsterAttack.name, true);
          createMonsterImpactEffect(endX, endY, monsterAttack.name);
          heroSprite.style.animation = "heroHit 0.6s ease-out";

          // Longer hit-stop for villain attacks (more impactful)
          createHitStop(200);

          // Enhanced screen shake for villains
          triggerScreenShake(12);
        }, 300);

        // Clean up projectile
        if (projectile.element.parentNode) {
          projectile.element.parentNode.removeChild(projectile.element);
        }
        projectile.active = false;

        // Remove from global projectiles array
        gameState.projectiles = gameState.projectiles.filter(
          (p) => p !== projectile
        );
      }
    };

    // Start the projectile animation
    animateProjectile();
  }, 200);

  // Reset animations after full sequence
  setTimeout(() => {
    heroSprite.style.animation = "";
    monsterSprite.style.animation = "";
  }, 2000);
}

function getMonsterProjectile(attackName) {
  const projectiles = {
    "Infinite Arrow": "🏹",
    "Ice Fang": "🧊",
    "Poison Bite": "💚",
    "Area Fire": "🔥",
    "Water Surge": "🌊",
    "Ice Storm": "❄️",
    "Thunder Strike": "⚡",
    "Strong Fireball": "💥",
    "Water Torrent": "💧",
    "Life Drain": "🩸",
    "Inferno Blast": "🔥💥",
    "Tsunami Wave": "🌊💨",
    "Absolute Zero": "❄️💎",
    "Forest Wrath": "🌿💥",
    "Lightning Storm": "⚡🌩️",
    "Wind Cutter": "🌪️⚔️",
  };
  return projectiles[attackName] || "💢";
}

function createMonsterImpactEffect(x, y, attackName) {
  const impact = document.createElement("div");
  impact.className = "monster-impact-effect";
  impact.innerHTML = getMonsterImpactEffect(attackName);
  impact.style.left = x + "px";
  impact.style.top = y + "px";

  const combatCharacters = document.getElementById("combatCharacters");
  combatCharacters.appendChild(impact);

  // Remove after animation
  setTimeout(() => {
    impact.remove();
  }, 1000);
}

function getMonsterImpactEffect(attackName) {
  if (attackName.includes("Fire") || attackName.includes("Inferno")) {
    return "🔥💥🔥";
  } else if (attackName.includes("Water") || attackName.includes("Tsunami")) {
    return "💦🌊💦";
  } else if (attackName.includes("Ice") || attackName.includes("Zero")) {
    return "❄️💎❄️";
  } else if (
    attackName.includes("Thunder") ||
    attackName.includes("Lightning")
  ) {
    return "⚡💥⚡";
  } else if (attackName.includes("Poison") || attackName.includes("Life")) {
    return "💚☠️💚";
  } else {
    return "💢💥💢";
  }
}

function showDamageNumber(damage, target, isCritical = false) {
  const combatEffects = document.getElementById("combatEffects");

  const damageElement = document.createElement("div");
  damageElement.className = `damage-number damage-${target}`;
  damageElement.textContent = `-${damage}`;

  if (isCritical) {
    damageElement.classList.add("damage-critical");
    damageElement.textContent = `CRITICAL! -${damage}`;
  }

  combatEffects.appendChild(damageElement);

  // Remove damage number after animation
  setTimeout(() => {
    combatEffects.removeChild(damageElement);
  }, 2000);
}

function monsterAttack(monsterAttack, damage) {
  if (!monsterAttack) {
    console.log("No monster attack data received");
    return;
  }

  console.log(
    `Monster attack: ${monsterAttack.name}, Damage: ${damage}, Hero health before: ${gameState.health}`
  );

  // Show monster attack message
  showCombatMessage(
    `${gameState.currentMonster.name} uses ${monsterAttack.name}!`
  );

  // Create monster projectile
  showMonsterAttackAnimation(monsterAttack);

  // Apply damage to hero
  setTimeout(() => {
    const oldHealth = gameState.health;
    gameState.health = Math.max(0, gameState.health - damage);
    console.log(
      `Hero health after attack: ${gameState.health} (was ${oldHealth}, took ${damage} damage)`
    );

    showDamageNumber(damage, "hero");
    updateGameUI();
    updateCombatUI();

    // Check if hero is defeated
    if (gameState.health <= 0) {
      setTimeout(() => {
        combatGameOver();
      }, 1000);
    } else {
      // Re-enable attack buttons for next turn
      setTimeout(() => {
        generateAttackButtons();
        showCombatMessage(
          `Choose your next attack! (${
            Object.values(gameState.availableAttacks).filter((a) => a.available)
              .length
          } attacks remaining)`
        );
      }, 1500);
    }
  }, 500);

  // Reset monster animation
  setTimeout(() => {
    monsterSprite.style.animation = "monsterIdle 2s ease-in-out infinite";
  }, 1000);
}

function updateCombatUI() {
  // Update hero HP
  const heroHpFill = document.getElementById("heroHpFill");
  const heroHpText = document.getElementById("heroHpText");

  if (heroHpFill && heroHpText) {
    const heroHpPercent = (gameState.health / gameState.maxHealth) * 100;
    heroHpFill.style.width = heroHpPercent + "%";
    heroHpText.textContent = `${gameState.health}/${gameState.maxHealth}`;
  }

  // Update hero mana
  updateManaUI();

  // Check if all attacks are used and set mana to 0
  if (gameState.availableAttacks) {
    const totalAttacks = Object.keys(gameState.availableAttacks).length;
    if (gameState.usedAttacks.length >= totalAttacks) {
      gameState.mana = 0;
      updateManaUI();
    }
  }

  // Update monster HP
  const monsterHpFill = document.getElementById("monsterHpFill");
  const monsterHpText = document.getElementById("monsterHpText");

  if (monsterHpFill && monsterHpText && gameState.monsterMaxHp) {
    const monsterHpPercent =
      (gameState.monsterHp / gameState.monsterMaxHp) * 100;
    monsterHpFill.style.width = monsterHpPercent + "%";
    monsterHpText.textContent = `${gameState.monsterHp}/${gameState.monsterMaxHp}`;
  }
}

function showCombatMessage(message) {
  const combatFeedback = document.getElementById("combatFeedback");
  if (!combatFeedback) return;

  const messageElement = document.createElement("div");
  messageElement.className = "combat-message";
  messageElement.innerHTML = message; // Use innerHTML to support formatting

  combatFeedback.appendChild(messageElement);
  combatFeedback.scrollTop = combatFeedback.scrollHeight;

  // Keep messages clean and concise - don't duplicate to dialogue area
  // The combat feedback section below the arena is sufficient
}

function monsterDefeated() {
  console.log("Monster defeated! Starting completion sequence...");

  showCombatMessage(
    `🎉 Victory! You defeated the ${gameState.currentMonster.name}! 🎉`
  );

  // Monster defeat animation
  const monsterSprite = document.getElementById("monsterSprite");
  if (monsterSprite) {
    monsterSprite.style.animation = "monsterDefeat 2s ease-out forwards";
  }

  // Award spell based on level
  setTimeout(() => {
    awardSpell(gameState.level);
  }, 1500);

  // Heal hero by 10%
  const healAmount = Math.floor(gameState.maxHealth * 0.1);
  gameState.health = Math.min(
    gameState.maxHealth,
    gameState.health + healAmount
  );
  gameState.score += 100; // Bonus score for defeating monster

  showDamageNumber(healAmount, "hero");
  setTimeout(() => {
    showFloatingText(`+${healAmount} Health Restored!`, "#4CAF50", "health");
    showFloatingText(`+100 Victory Bonus!`, "#FFD700", "score");
    updateGameUI();
    updateCombatUI();
  }, 1000);

  // Update user progress and redirect to levels
  console.log("Scheduling progress update in 4 seconds...");
  setTimeout(() => {
    console.log("Calling updateUserProgressAndComplete...");
    updateUserProgressAndComplete();
  }, 4000);
}

function updateUserProgressAndComplete() {
  try {
    // Update user progress in localStorage
    const users = JSON.parse(localStorage.getItem("gameUsers") || "[]");
    const currentUserData = localStorage.getItem("currentUser");

    if (!currentUserData) {
      console.error("No current user found");
      showLevelCompleteMessage();
      return;
    }

    const currentUser = JSON.parse(currentUserData);

    if (currentUser && currentUser.username) {
      const userIndex = users.findIndex(
        (u) => u && u.username === currentUser.username
      );

      if (userIndex !== -1) {
        // Initialize gameProgress if it doesn't exist
        if (!users[userIndex].gameProgress) {
          users[userIndex].gameProgress = {
            completedLevels: [],
            levelScores: {},
            totalScore: 0,
          };
        }

        // Add completed level if not already completed
        if (
          !users[userIndex].gameProgress.completedLevels.includes(
            gameState.level
          )
        ) {
          users[userIndex].gameProgress.completedLevels.push(gameState.level);
        }

        // Update level score if better
        const currentLevelScore =
          users[userIndex].gameProgress.levelScores[gameState.level] || 0;
        if (gameState.score > currentLevelScore) {
          users[userIndex].gameProgress.levelScores[gameState.level] =
            gameState.score;
        }

        // Update total score
        const levelScores = users[userIndex].gameProgress.levelScores || {};
        users[userIndex].gameProgress.totalScore = Object.values(levelScores)
          .filter((score) => typeof score === "number")
          .reduce((a, b) => a + b, 0);

        // Save updated user data
        localStorage.setItem("gameUsers", JSON.stringify(users));
        localStorage.setItem("currentUser", JSON.stringify(users[userIndex]));

        console.log("Progress updated:", users[userIndex].gameProgress);
      } else {
        console.error("User not found in users array");
      }
    } else {
      console.error("Invalid current user data");
    }
  } catch (error) {
    console.error("Error updating user progress:", error);
  }

  // Show completion message and redirect
  showLevelCompleteMessage();
}

function showLevelCompleteMessage() {
  console.log("Showing level complete message...");

  // Show simple completion message
  showCombatMessage(`🏆 Level ${gameState.level} Complete! 🏆`);
  showCombatMessage(`Excellent work, ${gameState.playerName}! Progress saved.`);

  // Direct redirect after delay
  console.log("Scheduling redirect to levels page...");
  setTimeout(() => {
    redirectToLevels();
  }, 3000);
}

function redirectToLevels() {
  console.log("Redirecting to levels page...");

  // Add transition effect
  document.body.style.transition = "opacity 0.5s ease-in-out";
  document.body.style.opacity = "0";

  setTimeout(() => {
    // Return to levels page to show updated progress
    console.log("Navigating to /levels");
    window.location.href = "/levels";
  }, 500);
}

function combatGameOver() {
  showCombatMessage(
    `💀 Defeat! The ${gameState.currentMonster.name} has overcome you! 💀`
  );

  setTimeout(() => {
    showGameOver();
  }, 2000);
}

function exitCombat() {
  gameState.combatMode = false;
  gameState.currentMonster = null;
  gameState.usedAttacks = [];

  // Switch back to text background music
  playTextMusic();

  // RESTORE TEXT OVERLAYS after combat
  const llmTextOverlay = document.getElementById("llmTextOverlay");
  if (llmTextOverlay) {
    llmTextOverlay.style.display = "block";
  }

  // REMOVE FULLSCREEN CLASS - Return to normal layout
  const comicPanelContainer = document.getElementById("storyMode");
  if (comicPanelContainer) {
    comicPanelContainer.classList.remove("combat-fullscreen");
  }

  // Hide combat elements (stats are now part of combat characters overlay)
  const combatCharacters = document.getElementById("combatCharacters");
  const combatArenaBackground = document.getElementById(
    "combatArenaBackground"
  );
  // Don't hide llmTextOverlay - text should persist until new scene

  if (combatCharacters) combatCharacters.style.display = "none";
  if (combatArenaBackground) combatArenaBackground.style.display = "none";
  // Keep scene background visible

  // Show victory message overlay on the scene (don't replace the image)
  const characterScene = document.getElementById("characterScene");
  if (characterScene) {
    // Add a temporary victory overlay
    const victoryOverlay = document.createElement("div");
    victoryOverlay.className = "victory-overlay";
    victoryOverlay.innerHTML =
      "🏆 Victory achieved! The path ahead is clear... 🏆";
    victoryOverlay.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0, 0, 0, 0.8);
      color: #ffd700;
      padding: 2rem;
      border-radius: 10px;
      font-size: 1.5rem;
      font-weight: bold;
      text-align: center;
      z-index: 15;
      animation: fadeIn 0.5s ease-in;
    `;
    characterScene.appendChild(victoryOverlay);

    // Remove victory overlay after 3 seconds
    setTimeout(() => {
      if (victoryOverlay.parentNode) {
        victoryOverlay.parentNode.removeChild(victoryOverlay);
      }
    }, 3000);
  }

  // Restore choices section
  const choicesTitle = document.getElementById("choicesTitle");
  const choiceButtons = document.getElementById("choiceButtons");
  const attackButtons = document.getElementById("attackButtons");
  const combatFeedback = document.getElementById("combatFeedback");

  if (choicesTitle) choicesTitle.textContent = "Your Actions";
  if (choiceButtons) choiceButtons.style.display = "flex";
  if (attackButtons) attackButtons.style.display = "none";
  if (combatFeedback) combatFeedback.style.display = "none";

  updateGameUI();

  // Reset combat state on backend
  fetch("/api/combat/reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });

  // Continue with story
  setTimeout(() => {
    gameState.sceneNumber++;
    loadScene();
  }, 2000);
}

// ====== AI ATTACK RECOMMENDATION SYSTEM ======

async function getAttackRecommendation() {
  try {
    // Check if this is the first recommendation (free) or requires payment
    if (gameState.recommendationsUsed > 0) {
      const healthCost = Math.ceil(gameState.maxHealth * 0.015); // 1.5% of max health

      const confirmPayment = confirm(
        `🔮 AI Oracle Consultation 🔮\n\n` +
          `This recommendation will cost ${healthCost} HP (1.5% of max health).\n` +
          `You currently have ${gameState.health} HP.\n\n` +
          `Do you want to proceed with the consultation?`
      );

      if (!confirmPayment) {
        return; // User declined to pay
      }

      if (gameState.health <= healthCost) {
        alert(
          `❌ Insufficient Health!\n\nYou need at least ${
            healthCost + 1
          } HP to consult the AI Oracle.\nCurrent HP: ${gameState.health}`
        );
        return;
      }

      // Deduct health cost
      gameState.health -= healthCost;
      updateGameUI();
      updateCombatUI();

      // Show payment confirmation
      showCombatMessage(
        `💰 Paid ${healthCost} HP for AI Oracle consultation. Health: ${gameState.health}/${gameState.maxHealth}`
      );
    } else {
      // First recommendation is free
      showCombatMessage(
        `🆓 First AI recommendation is FREE! Subsequent ones cost 1.5% health.`
      );
    }

    // Increment recommendations counter
    gameState.recommendationsUsed++;

    // Get list of available attacks (those not yet used)
    const availableAttackList = Object.keys(gameState.availableAttacks).filter(
      (attack) => !gameState.usedAttacks.includes(attack)
    );

    // If no attacks left, reset to all attacks
    if (availableAttackList.length === 0) {
      gameState.usedAttacks = []; // Reset used attacks
      availableAttackList.push(...Object.keys(gameState.availableAttacks));
    }

    const response = await fetch("/api/combat/recommend-attack", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        level: gameState.level,
        monster_hp: gameState.monsterHp,
        player_hp: gameState.health,
        used_attacks: gameState.usedAttacks,
        available_attacks: Object.keys(gameState.availableAttacks),
        turn: gameState.choicesMade + 1,
      }),
    });

    const data = await response.json();

    if (data.success) {
      displayAttackRecommendation(data.recommendation);
    } else {
      console.error("Failed to get attack recommendation:", data.error);
    }
  } catch (error) {
    console.error("Error fetching attack recommendation:", error);
  }
}

function displayAttackRecommendation(recommendation) {
  const aiRecommendation = document.getElementById("aiRecommendation");
  const recommendedAttackName = document.getElementById(
    "recommendedAttackName"
  );
  const attackConfidence = document.getElementById("attackConfidence");
  const recommendationReason = document.getElementById("recommendationReason");

  if (
    aiRecommendation &&
    recommendedAttackName &&
    attackConfidence &&
    recommendationReason
  ) {
    // Show the recommendation box
    aiRecommendation.style.display = "block";

    // Update the recommendation content
    const recommendedAttack = recommendation.primary_recommendation || "fire";
    recommendedAttackName.textContent = recommendedAttack;

    const confidence = Math.round((recommendation.confidence || 0.5) * 100);
    attackConfidence.textContent = `${confidence}%`;

    // Update confidence color based on value
    if (confidence >= 80) {
      attackConfidence.style.color = "#4CAF50"; // Green for high confidence
      attackConfidence.style.borderColor = "rgba(76, 175, 80, 0.3)";
      attackConfidence.style.backgroundColor = "rgba(76, 175, 80, 0.2)";
    } else if (confidence >= 60) {
      attackConfidence.style.color = "#FF9800"; // Orange for medium confidence
      attackConfidence.style.borderColor = "rgba(255, 152, 0, 0.3)";
      attackConfidence.style.backgroundColor = "rgba(255, 152, 0, 0.2)";
    } else {
      attackConfidence.style.color = "#f44336"; // Red for low confidence
      attackConfidence.style.borderColor = "rgba(244, 67, 54, 0.3)";
      attackConfidence.style.backgroundColor = "rgba(244, 67, 54, 0.2)";
    }

    // Enhanced reasoning with attack tracking info
    let reasoningText =
      recommendation.reasoning || "Strategic choice based on combat analysis";

    // Add information about remaining attacks
    if (recommendation.remaining_attacks !== undefined) {
      const totalAttacks = recommendation.total_attacks || 6;
      const remaining = recommendation.remaining_attacks;
      const used = (recommendation.used_attacks || []).length;

      if (remaining === 0) {
        reasoningText += " • All attacks used, cycling back";
      } else if (remaining === 1) {
        reasoningText += " • Last fresh attack!";
      } else {
        reasoningText += ` • ${remaining}/${totalAttacks} attacks unused`;
      }
    }

    recommendationReason.textContent = reasoningText;

    // Highlight the recommended attack button
    highlightRecommendedAttack(recommendedAttack);

    // Add animation to draw attention
    aiRecommendation.style.animation = "none";
    setTimeout(() => {
      aiRecommendation.style.animation = "aiRecommendationPulse 2s ease-in-out";
    }, 100);

    // Log attack status for debugging
    console.log(
      `AI Recommends: ${recommendedAttack} (${confidence}% confidence)`
    );
    console.log(`Used attacks: [${gameState.usedAttacks.join(", ")}]`);
    console.log(`Remaining: ${recommendation.remaining_attacks || "unknown"}`);
  }
}

function highlightRecommendedAttack(attackType) {
  // Remove previous highlights
  const attackButtons = document.querySelectorAll(".attack-btn");
  attackButtons.forEach((btn) => {
    btn.classList.remove("recommended-attack-highlight");
  });

  // Highlight the recommended attack button
  const recommendedButton = document.querySelector(
    `[data-attack="${attackType}"]`
  );
  if (recommendedButton) {
    recommendedButton.classList.add("recommended-attack-highlight");
  }
}

// ====== AI SPELL RECOMMENDATION SYSTEM ======
async function getSpellRecommendation() {
  try {
    // Check if this is the first spell recommendation (free) or requires payment
    if (gameState.spellRecommendationsUsed > 0) {
      const healthCost = Math.ceil(gameState.maxHealth * 0.015); // 1.5% of max health

      const confirmPayment = confirm(
        `🔮 Spell Oracle Consultation 🔮\n\n` +
          `This spell recommendation will cost ${healthCost} HP (1.5% of max health).\n` +
          `You currently have ${gameState.health} HP.\n\n` +
          `Do you want to proceed with the consultation?`
      );

      if (!confirmPayment) {
        return; // User declined to pay
      }

      if (gameState.health <= healthCost) {
        alert(
          `❌ Insufficient Health!\n\nYou need at least ${
            healthCost + 1
          } HP to consult the Spell Oracle.\nCurrent HP: ${gameState.health}`
        );
        return;
      }

      // Deduct health cost
      gameState.health -= healthCost;
      updateGameUI();
      updateCombatUI();

      // Show payment confirmation
      showCombatMessage(
        `💰 Paid ${healthCost} HP for Spell Oracle consultation. Health: ${gameState.health}/${gameState.maxHealth}`
      );
    } else {
      // First recommendation is free
      showCombatMessage(
        `🆓 First spell recommendation is FREE! Subsequent ones cost 1.5% health.`
      );
    }

    // Increment spell recommendations counter
    gameState.spellRecommendationsUsed++;

    // Get list of available spells (those acquired and not yet used)
    const availableSpells = Object.keys(gameState.spells).filter(
      (spellKey) =>
        gameState.spells[spellKey].acquired && !gameState.spells[spellKey].used
    );

    if (availableSpells.length === 0) {
      showCombatMessage("❌ No spells available for recommendation!");
      return;
    }

    // Prepare used spells data for the AI
    const usedSpells = {
      heal: gameState.spells.heal ? gameState.spells.heal.used : false,
      protect: gameState.spells.protect ? gameState.spells.protect.used : false,
      freeze: gameState.spells.freeze ? gameState.spells.freeze.used : false,
    };

    // Make request to backend for spell recommendation
    const response = await fetch("/api/combat/recommend-spell", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        hero_hp: gameState.health,
        hero_mana: gameState.mana,
        monster_hp: gameState.monsterHp,
        used_spells: usedSpells,
        level: gameState.level,
        difficulty: gameState.difficulty,
      }),
    });

    const data = await response.json();

    if (!data.success) {
      console.error("Failed to get spell recommendation:", data.error);
      showCombatMessage(`❌ Spell Oracle failed to respond: ${data.error}`);
      return;
    }

    // Display the spell recommendation
    displaySpellRecommendation(data);
  } catch (error) {
    console.error("Error getting spell recommendation:", error);
    showCombatMessage("❌ Connection to Spell Oracle failed!");
  }
}

function displaySpellRecommendation(recommendation) {
  const spellRecommendation = document.getElementById("spellRecommendation");
  const recommendedSpellName = document.getElementById("recommendedSpellName");
  const spellConfidence = document.getElementById("spellConfidence");
  const spellRecommendationReason = document.getElementById(
    "spellRecommendationReason"
  );

  if (
    spellRecommendation &&
    recommendedSpellName &&
    spellConfidence &&
    spellRecommendationReason
  ) {
    spellRecommendation.style.display = "block";

    const recommendedSpell = recommendation.spell;
    const confidence = `${Math.round(recommendation.confidence)}%`;

    recommendedSpellName.textContent =
      recommendedSpell.charAt(0).toUpperCase() + recommendedSpell.slice(1);
    spellConfidence.textContent = confidence;

    let reasoningText =
      recommendation.reason ||
      "Strategic spell choice based on combat analysis";

    spellRecommendationReason.textContent = reasoningText;

    // Highlight the recommended spell button
    highlightRecommendedSpell(recommendedSpell);

    // Add animation to draw attention
    spellRecommendation.style.animation = "none";
    setTimeout(() => {
      spellRecommendation.style.animation =
        "aiRecommendationPulse 2s ease-in-out";
    }, 100);

    // Log spell status for debugging
    console.log(
      `Spell AI Recommends: ${recommendedSpell} (${confidence} confidence)`
    );
    console.log(
      `Used spells: [${Object.entries(gameState.spells)
        .filter(([key, spell]) => spell.used)
        .map(([key, spell]) => key)
        .join(", ")}]`
    );
  }
}

function highlightRecommendedSpell(spellType) {
  // Remove previous highlights
  const spellButtons = document.querySelectorAll(".spell-btn");
  spellButtons.forEach((btn) => {
    btn.classList.remove("recommended-spell-highlight");
  });

  // Highlight the recommended spell button
  const recommendedButton = document.querySelector(
    `[data-spell="${spellType}"]`
  );
  if (recommendedButton) {
    recommendedButton.classList.add("recommended-spell-highlight");
  }
}

// Add hero attack animation CSS
const combatStyles = document.createElement("style");
combatStyles.textContent = `
  @keyframes heroAttack {
    0% { transform: translateX(0) scale(1); }
    50% { transform: translateX(20px) scale(1.1); }
    100% { transform: translateX(0) scale(1); }
  }
  
  @keyframes monsterAttack {
    0% { transform: translateX(0) scale(1); }
    50% { transform: translateX(-20px) scale(1.1); }
    100% { transform: translateX(0) scale(1); }
  }
  
  @keyframes monsterDefeat {
    0% { transform: scale(1) rotate(0deg); opacity: 1; }
    50% { transform: scale(1.2) rotate(180deg); opacity: 0.5; }
    100% { transform: scale(0) rotate(360deg); opacity: 0; }
  }

  @keyframes aiRecommendationPulse {
    0% { transform: scale(1); box-shadow: 0 4px 15px rgba(74, 144, 226, 0.3); }
    50% { transform: scale(1.02); box-shadow: 0 6px 25px rgba(74, 144, 226, 0.5); }
    100% { transform: scale(1); box-shadow: 0 4px 15px rgba(74, 144, 226, 0.3); }
  }

  .recommended-attack-highlight {
    box-shadow: 0 0 20px #ffd700 !important;
    border-color: #ffd700 !important;
    animation: recommendedGlow 2s ease-in-out infinite !important;
  }

  @keyframes recommendedGlow {
    0%, 100% { box-shadow: 0 0 20px #ffd700; }
    50% { box-shadow: 0 0 30px #ffd700, 0 0 40px #ffd700; }
  }
`;
document.head.appendChild(combatStyles);

// === ONE PIECE STYLE HAKI AURA SYSTEM ===

function releaseHaki(level) {
  const aura = document.querySelector(".haki-aura");
  if (!aura) return;

  // Remove any existing haki class
  aura.className = "haki-aura";

  if (level > 0) {
    gameState.hakiActive = true;
    gameState.hakiLevel = level;
    aura.classList.add(`haki-level-${level}`);

    // Add particle effects for higher levels
    if (level >= 3) {
      generateAuraParticles(level);
    }

    // Screen flash effect for maximum level
    if (level >= 5) {
      triggerScreenFlash();
    }
  }

  // Remove the aura after duration based on level
  const duration = 2000 + level * 1000; // Higher levels last longer
  setTimeout(() => {
    gameState.hakiActive = false;
    gameState.hakiLevel = 1;
    aura.className = "haki-aura";
    clearAuraParticles();
  }, duration);
}

function releaseMonsterHaki(level) {
  const aura = document.querySelector("#monsterHakiAura");
  if (!aura) return;

  // Remove any existing haki class
  aura.className = "haki-aura";

  if (level > 0) {
    // Use intimidating villain Haki instead of regular haki (much more powerful)
    aura.classList.add(`villain-haki-level-${level}`);

    // Villains get particle effects at ALL levels (more intimidating)
    generateVillainAuraParticles(level);

    // Enhanced screen effects for villains
    if (level >= 3) {
      triggerVillainScreenDistortion();
    }

    if (level >= 4) {
      triggerScreenTear();
    }

    // Ultimate terror screen break for level 5 villains
    if (level >= 5) {
      triggerUltimateScreenBreak();
    }
  }

  // Longer duration for villains - they're more powerful
  const duration = 2500 + level * 1200; // Much longer than hero Haki
  setTimeout(() => {
    aura.className = "haki-aura";
    clearVillainAuraParticles();
  }, duration);
}

function generateAuraParticles(level) {
  const arena = document.getElementById("combatCharacters");
  if (!arena) return;

  const particleCount = level * 10; // More particles for higher levels

  for (let i = 0; i < particleCount; i++) {
    setTimeout(() => {
      const particle = document.createElement("div");
      particle.className = `aura-particle level-${level}`;

      const heroSprite = document.getElementById("heroSprite");
      const heroRect = heroSprite
        ? heroSprite.getBoundingClientRect()
        : { left: 50, top: 50, width: 100, height: 100 };
      const arenaRect = arena.getBoundingClientRect();

      // Position around hero
      const angle = Math.random() * Math.PI * 2;
      const radius = 80 + Math.random() * 50;
      const x =
        heroRect.left -
        arenaRect.left +
        heroRect.width / 2 +
        Math.cos(angle) * radius;
      const y =
        heroRect.top -
        arenaRect.top +
        heroRect.height / 2 +
        Math.sin(angle) * radius;

      particle.style.left = x + "px";
      particle.style.top = y + "px";

      arena.appendChild(particle);
      gameState.auraParticles.push(particle);

      // Remove particle after animation
      setTimeout(() => {
        if (particle.parentNode) {
          particle.parentNode.removeChild(particle);
        }
        gameState.auraParticles = gameState.auraParticles.filter(
          (p) => p !== particle
        );
      }, 2000);
    }, i * 50);
  }
}

function generateMonsterAuraParticles(level) {
  const arena = document.getElementById("combatCharacters");
  if (!arena) return;

  const particleCount = level * 8; // Slightly fewer particles for monsters

  for (let i = 0; i < particleCount; i++) {
    setTimeout(() => {
      const particle = document.createElement("div");
      particle.className = `aura-particle level-${level} monster-particle`;

      const monsterSprite = document.getElementById("monsterSprite");
      const monsterRect = monsterSprite
        ? monsterSprite.getBoundingClientRect()
        : { left: 200, top: 50, width: 100, height: 100 };
      const arenaRect = arena.getBoundingClientRect();

      // Position around monster
      const angle = Math.random() * Math.PI * 2;
      const radius = 70 + Math.random() * 40;
      const x =
        monsterRect.left -
        arenaRect.left +
        monsterRect.width / 2 +
        Math.cos(angle) * radius;
      const y =
        monsterRect.top -
        arenaRect.top +
        monsterRect.height / 2 +
        Math.sin(angle) * radius;

      particle.style.left = x + "px";
      particle.style.top = y + "px";

      arena.appendChild(particle);
      gameState.auraParticles.push(particle);

      // Remove particle after animation
      setTimeout(() => {
        if (particle.parentNode) {
          particle.parentNode.removeChild(particle);
        }
        gameState.auraParticles = gameState.auraParticles.filter(
          (p) => p !== particle
        );
      }, 1800);
    }, i * 60);
  }
}

function clearAuraParticles() {
  gameState.auraParticles.forEach((particle) => {
    if (particle.parentNode) {
      particle.parentNode.removeChild(particle);
    }
  });
  gameState.auraParticles = [];
}

function clearMonsterAuraParticles() {
  // Clear only monster particles
  gameState.auraParticles.forEach((particle) => {
    if (
      particle.classList.contains("monster-particle") &&
      particle.parentNode
    ) {
      particle.parentNode.removeChild(particle);
    }
  });
  gameState.auraParticles = gameState.auraParticles.filter(
    (p) => !p.classList.contains("monster-particle")
  );
}

// === INTIMIDATING VILLAIN AURA SYSTEM ===

function generateVillainAuraParticles(level) {
  const arena = document.getElementById("combatCharacters");
  if (!arena) return;

  // Villains generate more particles than heroes at ALL levels
  const particleCount = level * 15 + 20; // Base 20 + 15 per level (much more than heroes)

  for (let i = 0; i < particleCount; i++) {
    setTimeout(() => {
      const particle = document.createElement("div");
      particle.className = `villain-aura-particle villain-level-${level}`;

      const monsterSprite = document.getElementById("monsterSprite");
      const monsterRect = monsterSprite
        ? monsterSprite.getBoundingClientRect()
        : { left: 200, top: 50, width: 100, height: 100 };
      const arenaRect = arena.getBoundingClientRect();

      // Position around monster with larger intimidating radius
      const angle = Math.random() * Math.PI * 2;
      const radius = 100 + Math.random() * 80; // Larger radius than hero particles
      const x =
        monsterRect.left -
        arenaRect.left +
        monsterRect.width / 2 +
        Math.cos(angle) * radius;
      const y =
        monsterRect.top -
        arenaRect.top +
        monsterRect.height / 2 +
        Math.sin(angle) * radius;

      particle.style.left = x + "px";
      particle.style.top = y + "px";

      arena.appendChild(particle);
      gameState.auraParticles.push(particle);

      // Villain particles last longer and are more persistent
      const particleLifetime = 3000 + level * 500; // Much longer than hero particles
      setTimeout(() => {
        if (particle.parentNode) {
          particle.parentNode.removeChild(particle);
        }
        gameState.auraParticles = gameState.auraParticles.filter(
          (p) => p !== particle
        );
      }, particleLifetime);
    }, i * 30); // Faster spawning for more overwhelming effect
  }
}

function clearVillainAuraParticles() {
  // Clear only villain particles
  gameState.auraParticles.forEach((particle) => {
    if (
      particle.classList.contains("villain-aura-particle") &&
      particle.parentNode
    ) {
      particle.parentNode.removeChild(particle);
    }
  });
  gameState.auraParticles = gameState.auraParticles.filter(
    (p) => !p.classList.contains("villain-aura-particle")
  );
}

function triggerVillainScreenDistortion() {
  const distortion = document.createElement("div");
  distortion.className = "villain-screen-distortion";
  distortion.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: radial-gradient(circle, rgba(139, 0, 0, 0.2), rgba(75, 0, 75, 0.1));
    z-index: 9998;
    pointer-events: none;
    animation: villain-distortion 2s ease-out;
  `;

  // Add keyframes for villain distortion
  if (!document.getElementById("villain-distortion-style")) {
    const style = document.createElement("style");
    style.id = "villain-distortion-style";
    style.textContent = `
      @keyframes villain-distortion {
        0% { opacity: 0; filter: blur(0px) hue-rotate(0deg); }
        25% { opacity: 0.8; filter: blur(2px) hue-rotate(90deg); }
        50% { opacity: 1; filter: blur(4px) hue-rotate(180deg); }
        75% { opacity: 0.6; filter: blur(2px) hue-rotate(270deg); }
        100% { opacity: 0; filter: blur(0px) hue-rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(distortion);

  setTimeout(() => {
    if (distortion.parentNode) {
      document.body.removeChild(distortion);
    }
  }, 2000);
}

function triggerScreenTear() {
  const tear = document.createElement("div");
  tear.className = "villain-screen-tear";
  tear.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: linear-gradient(45deg, rgba(255, 0, 0, 0.3), rgba(139, 0, 139, 0.2));
    z-index: 9997;
    pointer-events: none;
    animation: villain-tear 1.5s ease-out;
  `;

  // Add keyframes for screen tear
  if (!document.getElementById("villain-tear-style")) {
    const style = document.createElement("style");
    style.id = "villain-tear-style";
    style.textContent = `
      @keyframes villain-tear {
        0% { 
          opacity: 0; 
          clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);
        }
        25% { 
          opacity: 0.9; 
          clip-path: polygon(10% 0, 90% 10%, 95% 90%, 5% 100%);
        }
        50% { 
          opacity: 1; 
          clip-path: polygon(5% 5%, 95% 0, 100% 95%, 0 100%);
        }
        75% { 
          opacity: 0.7; 
          clip-path: polygon(0 10%, 85% 5%, 90% 95%, 15% 90%);
        }
        100% { 
          opacity: 0; 
          clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);
        }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(tear);

  setTimeout(() => {
    if (tear.parentNode) {
      document.body.removeChild(tear);
    }
  }, 1500);
}

function triggerUltimateScreenBreak() {
  const screenBreak = document.createElement("div");
  screenBreak.className = "villain-ultimate-break";
  screenBreak.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: radial-gradient(circle, rgba(255, 0, 0, 0.6), rgba(0, 0, 0, 0.4));
    z-index: 9999;
    pointer-events: none;
    animation: ultimate-break 3s ease-out;
  `;

  // Add keyframes for ultimate screen break
  if (!document.getElementById("ultimate-break-style")) {
    const style = document.createElement("style");
    style.id = "ultimate-break-style";
    style.textContent = `
      @keyframes ultimate-break {
        0% { 
          opacity: 0; 
          filter: brightness(1) contrast(1) invert(0);
          transform: scale(1);
        }
        10% { 
          opacity: 0.3; 
          filter: brightness(3) contrast(2) invert(0.2);
          transform: scale(1.02);
        }
        20% { 
          opacity: 0.7; 
          filter: brightness(2) contrast(3) invert(0.4);
          transform: scale(0.98);
        }
        30% { 
          opacity: 1; 
          filter: brightness(4) contrast(2) invert(0.6);
          transform: scale(1.05);
        }
        50% { 
          opacity: 0.9; 
          filter: brightness(1.5) contrast(4) invert(0.8);
          transform: scale(0.95);
        }
        70% { 
          opacity: 0.6; 
          filter: brightness(2.5) contrast(1.5) invert(0.4);
          transform: scale(1.02);
        }
        90% { 
          opacity: 0.2; 
          filter: brightness(1.2) contrast(1.2) invert(0.1);
          transform: scale(0.99);
        }
        100% { 
          opacity: 0; 
          filter: brightness(1) contrast(1) invert(0);
          transform: scale(1);
        }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(screenBreak);

  // Add screen shake during ultimate break
  triggerScreenShake(15);

  setTimeout(() => {
    if (screenBreak.parentNode) {
      document.body.removeChild(screenBreak);
    }
  }, 3000);
}

function triggerScreenFlash() {
  const flash = document.createElement("div");
  flash.className = "screen-flash";
  document.body.appendChild(flash);

  setTimeout(() => {
    document.body.removeChild(flash);
  }, 500);
}

// === MULTI-STAGE ATTACK SYSTEM ===

function createThunderProjectile(startX, startY, targetX, targetY, attackName) {
  const arena = document.getElementById("combatCharacters");
  if (!arena) return null;

  const thunderAttack = {
    x: startX,
    y: startY,
    targetX: targetX,
    targetY: targetY,
    width: 20,
    height: 20,
    speed: 8,
    element: document.createElement("div"),
    attackName: attackName,
    active: true,
  };

  thunderAttack.element.className = "thunder-projectile";
  thunderAttack.element.innerHTML = getProjectileIcon(attackName);
  thunderAttack.element.style.left = startX + "px";
  thunderAttack.element.style.top = startY + "px";

  arena.appendChild(thunderAttack.element);
  gameState.projectiles.push(thunderAttack);

  return thunderAttack;
}

function getProjectileIcon(attackName) {
  const icons = {
    Fireball: "🔥",
    "Ice Shard": "❄️",
    "Lightning Bolt": "⚡",
    "Wind Slash": "💨",
    "Earth Spike": "🪨",
    "Life Drain": "🌿",
    "Shadow Strike": "🌑",
    "Poison Dart": "☠️",
  };
  return icons[attackName] || "⚡";
}

function updateProjectiles() {
  gameState.projectiles = gameState.projectiles.filter((projectile) => {
    if (!projectile.active) return false;

    // Calculate direction towards target
    const dx = projectile.targetX - projectile.x;
    const dy = projectile.targetY - projectile.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Move projectile
    if (distance > 10) {
      projectile.x += (dx / distance) * projectile.speed;
      projectile.y += (dy / distance) * projectile.speed;

      // Update DOM position
      projectile.element.style.left = projectile.x + "px";
      projectile.element.style.top = projectile.y + "px";

      return true; // Keep projectile active
    } else {
      // Hit target! Trigger lightning strike
      triggerLightningStrike(
        projectile.targetX,
        projectile.targetY,
        projectile.attackName
      );

      // Clean up projectile
      if (projectile.element.parentNode) {
        projectile.element.parentNode.removeChild(projectile.element);
      }

      projectile.active = false;
      return false; // Remove from array
    }
  });
}

function triggerLightningStrike(targetX, targetY, attackName) {
  const arena = document.getElementById("combatCharacters");
  if (!arena) return;

  const lightning = document.createElement("div");
  lightning.className = `lightning-strike ${attackName
    .toLowerCase()
    .replace(/\s+/g, "-")}`;
  lightning.innerHTML = getLightningIcon(attackName);

  // Position lightning above the target
  lightning.style.left = targetX + "px";
  lightning.style.top = targetY - 200 + "px";

  arena.appendChild(lightning);

  // Trigger strike animation
  setTimeout(() => {
    lightning.classList.add("striking");
  }, 50);

  // Create impact effects
  setTimeout(() => {
    createLightningImpactEffect(targetX, targetY, attackName);
    triggerScreenShake(8);
  }, 300);

  // Clean up after animation
  setTimeout(() => {
    if (lightning.parentNode) {
      lightning.parentNode.removeChild(lightning);
    }
  }, 1000);
}

function getLightningIcon(attackName) {
  const lightningEffects = {
    Fireball: "🔥⚡🔥",
    "Ice Shard": "❄️⚡❄️",
    "Lightning Bolt": "⚡⚡⚡",
    "Wind Slash": "💨⚡💨",
    "Earth Spike": "🪨⚡🪨",
    "Life Drain": "🌿⚡🌿",
    "Shadow Strike": "🌑⚡🌑",
    "Poison Dart": "☠️⚡☠️",
  };
  return lightningEffects[attackName] || "⚡⚡⚡";
}

function createLightningImpactEffect(x, y, attackName) {
  const arena = document.getElementById("combatCharacters");
  if (!arena) return;

  // Create burst particles
  for (let i = 0; i < 12; i++) {
    const particle = document.createElement("div");
    particle.className = `lightning-impact-particle ${attackName
      .toLowerCase()
      .replace(/\s+/g, "-")}`;

    const angle = (i * 30 * Math.PI) / 180;
    const velocity = 50 + Math.random() * 30;

    particle.style.left = x + "px";
    particle.style.top = y + "px";
    particle.innerHTML = getAttackElementIcon(attackName);

    arena.appendChild(particle);

    // Animate particle outward
    const endX = x + Math.cos(angle) * velocity;
    const endY = y + Math.sin(angle) * velocity;

    particle.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        {
          transform: `translate(${endX - x}px, ${endY - y}px) scale(0.3)`,
          opacity: 0,
        },
      ],
      {
        duration: 600,
        easing: "ease-out",
      }
    ).onfinish = () => {
      if (particle.parentNode) {
        particle.parentNode.removeChild(particle);
      }
    };
  }
}

function getAttackElementIcon(attackName) {
  const elements = {
    Fireball: "🔥",
    "Ice Shard": "❄️",
    "Lightning Bolt": "⚡",
    "Wind Slash": "💨",
    "Earth Spike": "🪨",
    "Life Drain": "🌿",
    "Shadow Strike": "🌑",
    "Poison Dart": "☠️",
  };
  return elements[attackName] || "✨";
}

// Game loop for projectiles
function startProjectileLoop() {
  function loop() {
    updateProjectiles();
    requestAnimationFrame(loop);
  }
  loop();
}

// Start the projectile animation loop when combat begins
document.addEventListener("DOMContentLoaded", function () {
  setTimeout(startProjectileLoop, 1000);
});

// === ADVANCED ONE PIECE STYLE CANVAS ANIMATION SYSTEM ===

function initializeCanvasSystem() {
  // Canvas will be initialized when combat starts to avoid performance issues
  console.log("Canvas system ready for combat initialization");
}

function initializeCombatCanvas() {
  const canvas = document.getElementById("combatCanvas");
  if (!canvas) return;

  const arena = document.getElementById("combatCharacters");
  const arenaRect = arena.getBoundingClientRect();

  // Set canvas size to match arena
  canvas.width = arenaRect.width;
  canvas.height = arenaRect.height;

  gameState.canvas = canvas;
  gameState.ctx = canvas.getContext("2d");

  // Start the advanced animation loop
  if (!gameState.gameLoopRunning) {
    startAdvancedGameLoop();
  }

  console.log("Advanced canvas animation system initialized");
}

function startAdvancedGameLoop() {
  gameState.gameLoopRunning = true;
  gameState.lastFrameTime = performance.now();

  function gameLoop(currentTime) {
    if (!gameState.gameLoopRunning || !gameState.ctx) return;

    const deltaTime = currentTime - gameState.lastFrameTime;
    gameState.lastFrameTime = currentTime;

    // Clear canvas for this frame
    gameState.ctx.clearRect(
      0,
      0,
      gameState.canvas.width,
      gameState.canvas.height
    );

    // Update and draw all epic effects
    updateCanvasParticles(deltaTime);
    updateSlashArcs(deltaTime);
    updateMotionBlurs(deltaTime);
    updateImpactExplosions(deltaTime);
    updateSpeedLines(deltaTime);
    updateHitStops(deltaTime);

    // Draw everything
    drawCanvasParticles();
    drawSlashArcs();
    drawMotionBlurs();
    drawImpactExplosions();
    drawSpeedLines();

    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
}

// === CONQUEROR'S HAKI BURST (PARTICLE SYSTEM) ===

function createHakiBurst(x, y, level, isVillain = false) {
  const particleCount = level * 30 + (isVillain ? 50 : 20); // Villains get more particles
  const colors = isVillain
    ? ["rgba(139, 0, 0, 0.9)", "rgba(255, 0, 0, 0.8)", "rgba(75, 0, 75, 0.7)"]
    : [
        "rgba(255, 100, 0, 0.8)",
        "rgba(255, 0, 0, 0.7)",
        "rgba(255, 50, 0, 0.6)",
      ];

  for (let i = 0; i < particleCount; i++) {
    const angle = ((Math.PI * 2) / particleCount) * i + Math.random() * 0.5;
    const speed = 3 + Math.random() * (level * 2);
    const size = 2 + Math.random() * (level * 1.5);

    gameState.canvasParticles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: size,
      life: 60 + level * 20, // Lifespan in frames
      maxLife: 60 + level * 20,
      color: colors[Math.floor(Math.random() * colors.length)],
      type: "hakiBurst",
      isVillain: isVillain,
    });
  }
}

function updateCanvasParticles(deltaTime) {
  gameState.canvasParticles = gameState.canvasParticles.filter((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.life--;

    // Add gravity and fade for realism
    if (particle.type === "hakiBurst") {
      particle.vy += 0.1; // Gravity
      particle.vx *= 0.99; // Air resistance
    }

    return particle.life > 0;
  });
}

function drawCanvasParticles() {
  if (!gameState.ctx) return;

  gameState.canvasParticles.forEach((particle) => {
    const alpha = particle.life / particle.maxLife;
    const currentSize = particle.size * (alpha + 0.3);

    gameState.ctx.save();
    gameState.ctx.globalAlpha = alpha;

    if (particle.isVillain) {
      // Villain particles have menacing glow
      gameState.ctx.shadowColor = particle.color;
      gameState.ctx.shadowBlur = currentSize * 2;
    }

    gameState.ctx.fillStyle = particle.color;
    gameState.ctx.beginPath();
    gameState.ctx.arc(particle.x, particle.y, currentSize, 0, Math.PI * 2);
    gameState.ctx.fill();

    gameState.ctx.restore();
  });
}

// === DIVINE DEPARTURE (SLASH ARCS) ===

function createSlashArc(
  startX,
  startY,
  endX,
  endY,
  attackType,
  isVillain = false
) {
  const colors = getSlashColors(attackType, isVillain);

  gameState.slashArcs.push({
    startX: startX,
    startY: startY,
    endX: endX,
    endY: endY,
    currentX: startX,
    currentY: startY,
    progress: 0,
    speed: 0.15, // Speed of slash progression
    width: isVillain ? 30 : 20,
    colors: colors,
    life: 30, // Frames
    maxLife: 30,
    attackType: attackType,
    isVillain: isVillain,
  });
}

function getSlashColors(attackType, isVillain) {
  const baseColors = {
    Fireball: isVillain ? ["#ff0000", "#8b0000"] : ["#ff4500", "#ffa500"],
    "Ice Shard": isVillain ? ["#4b0082", "#000080"] : ["#00bfff", "#87ceeb"],
    "Lightning Bolt": isVillain
      ? ["#ff00ff", "#8b008b"]
      : ["#ffff00", "#ffd700"],
    "Wind Slash": isVillain ? ["#228b22", "#006400"] : ["#90ee90", "#98fb98"],
    "Earth Spike": isVillain ? ["#8b4513", "#654321"] : ["#daa520", "#cd853f"],
    "Life Drain": isVillain ? ["#8b0000", "#4b0082"] : ["#32cd32", "#228b22"],
    "Shadow Strike": isVillain
      ? ["#000000", "#4b0082"]
      : ["#4b0082", "#8a2be2"],
    "Poison Dart": isVillain ? ["#9acd32", "#8b0000"] : ["#9acd32", "#7fff00"],
  };

  return (
    baseColors[attackType] ||
    (isVillain ? ["#8b0000", "#4b0082"] : ["#ffd700", "#ff4500"])
  );
}

function updateSlashArcs(deltaTime) {
  gameState.slashArcs = gameState.slashArcs.filter((slash) => {
    slash.progress += slash.speed;
    slash.life--;

    // Update current position
    slash.currentX =
      slash.startX + (slash.endX - slash.startX) * slash.progress;
    slash.currentY =
      slash.startY + (slash.endY - slash.startY) * slash.progress;

    return slash.life > 0 && slash.progress <= 1;
  });
}

function drawSlashArcs() {
  if (!gameState.ctx) return;

  gameState.slashArcs.forEach((slash) => {
    const alpha = slash.life / slash.maxLife;

    gameState.ctx.save();
    gameState.ctx.globalAlpha = alpha;
    gameState.ctx.lineCap = "round";

    // Create gradient for the slash
    const gradient = gameState.ctx.createLinearGradient(
      slash.startX,
      slash.startY,
      slash.currentX,
      slash.currentY
    );
    gradient.addColorStop(0, slash.colors[0] + "00"); // Transparent start
    gradient.addColorStop(0.5, slash.colors[0]);
    gradient.addColorStop(1, slash.colors[1]);

    // Main slash line
    gameState.ctx.strokeStyle = gradient;
    gameState.ctx.lineWidth = slash.width;
    gameState.ctx.beginPath();
    gameState.ctx.moveTo(slash.startX, slash.startY);
    gameState.ctx.lineTo(slash.currentX, slash.currentY);
    gameState.ctx.stroke();

    // Glow effect
    if (slash.isVillain) {
      gameState.ctx.shadowColor = slash.colors[0];
      gameState.ctx.shadowBlur = slash.width;
      gameState.ctx.stroke();
    }

    gameState.ctx.restore();
  });
}

// === MOTION BLUR / AFTER-IMAGES ===

function createMotionBlur(elementId, direction) {
  const element = document.getElementById(elementId);
  if (!element) return;

  const rect = element.getBoundingClientRect();
  const arena = document.getElementById("combatCharacters");
  const arenaRect = arena.getBoundingClientRect();

  const relativeX = rect.left - arenaRect.left;
  const relativeY = rect.top - arenaRect.top;

  // Create multiple after-images
  for (let i = 1; i <= 5; i++) {
    gameState.motionBlurs.push({
      x: relativeX - direction.x * i * 10,
      y: relativeY - direction.y * i * 10,
      width: rect.width,
      height: rect.height,
      opacity: 0.3 - i * 0.05,
      life: 10 + i,
      elementId: elementId,
    });
  }
}

function updateMotionBlurs(deltaTime) {
  gameState.motionBlurs = gameState.motionBlurs.filter((blur) => {
    blur.life--;
    blur.opacity *= 0.9; // Fade out
    return blur.life > 0;
  });
}

function drawMotionBlurs() {
  if (!gameState.ctx) return;

  gameState.motionBlurs.forEach((blur) => {
    gameState.ctx.save();
    gameState.ctx.globalAlpha = blur.opacity;
    gameState.ctx.fillStyle =
      blur.elementId === "heroSprite"
        ? "rgba(0, 100, 200, 0.3)"
        : "rgba(200, 0, 0, 0.3)";
    gameState.ctx.fillRect(blur.x, blur.y, blur.width, blur.height);
    gameState.ctx.restore();
  });
}

// === IMPACT EXPLOSIONS ===

function createImpactExplosion(x, y, attackType, isVillain = false) {
  const colors = getSlashColors(attackType, isVillain);
  const particleCount = isVillain ? 40 : 25;

  // White flash effect
  createWhiteFlash();

  // Explosion particles
  for (let i = 0; i < particleCount; i++) {
    const angle = ((Math.PI * 2) / particleCount) * i;
    const speed = 5 + Math.random() * 10;
    const size = 3 + Math.random() * 5;

    gameState.canvasParticles.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: size,
      life: 20,
      maxLife: 20,
      color: colors[Math.floor(Math.random() * colors.length)],
      type: "explosion",
      isVillain: isVillain,
    });
  }

  // Screen shake
  triggerScreenShake(isVillain ? 15 : 10);
}

function createWhiteFlash() {
  if (!gameState.ctx) return;

  gameState.ctx.save();
  gameState.ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  gameState.ctx.fillRect(0, 0, gameState.canvas.width, gameState.canvas.height);
  gameState.ctx.restore();

  setTimeout(() => {
    // Flash is automatically cleared by the game loop
  }, 50);
}

function updateImpactExplosions(deltaTime) {
  // Impact explosions are handled by the particle system
}

function drawImpactExplosions() {
  // Impact explosions are handled by the particle system
}

// === SPEED LINES ===

function createSpeedLines(direction, intensity = 5) {
  const lineCount = intensity * 10;

  for (let i = 0; i < lineCount; i++) {
    gameState.speedLines.push({
      x: Math.random() * gameState.canvas.width,
      y: Math.random() * gameState.canvas.height,
      length: 50 + Math.random() * 100,
      angle: Math.atan2(direction.y, direction.x),
      speed: 10 + Math.random() * 20,
      life: 15,
      width: 1 + Math.random() * 2,
    });
  }
}

function updateSpeedLines(deltaTime) {
  gameState.speedLines = gameState.speedLines.filter((line) => {
    line.x += Math.cos(line.angle + Math.PI) * line.speed; // Opposite direction
    line.y += Math.sin(line.angle + Math.PI) * line.speed;
    line.life--;
    return line.life > 0;
  });
}

function drawSpeedLines() {
  if (!gameState.ctx) return;

  gameState.speedLines.forEach((line) => {
    gameState.ctx.save();
    gameState.ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    gameState.ctx.lineWidth = line.width;
    gameState.ctx.beginPath();
    gameState.ctx.moveTo(line.x, line.y);
    gameState.ctx.lineTo(
      line.x + Math.cos(line.angle) * line.length,
      line.y + Math.sin(line.angle) * line.length
    );
    gameState.ctx.stroke();
    gameState.ctx.restore();
  });
}

// === HIT-STOP / FREEZE FRAME ===

function createHitStop(duration = 100) {
  gameState.hitStops.push({
    duration: duration,
    remaining: duration,
  });
}

function updateHitStops(deltaTime) {
  gameState.hitStops = gameState.hitStops.filter((hitStop) => {
    hitStop.remaining -= deltaTime;

    if (hitStop.remaining > 0) {
      // Freeze effect - don't update other animations
      return true;
    }
    return false;
  });
}

// === INTEGRATION WITH EXISTING ATTACK SYSTEM ===

// Enhanced versions of your existing functions
function enhancedPerformAttack(attackType) {
  // Initialize canvas if not already done
  if (!gameState.canvas) {
    initializeCombatCanvas();
  }

  // Get character positions
  const heroSprite = document.getElementById("heroSprite");
  const monsterSprite = document.getElementById("monsterSprite");

  if (heroSprite && monsterSprite) {
    const heroRect = heroSprite.getBoundingClientRect();
    const monsterRect = monsterSprite.getBoundingClientRect();
    const arena = document.getElementById("combatCharacters");
    const arenaRect = arena.getBoundingClientRect();

    const heroX = heroRect.left - arenaRect.left + heroRect.width / 2;
    const heroY = heroRect.top - arenaRect.top + heroRect.height / 2;
    const monsterX = monsterRect.left - arenaRect.left + monsterRect.width / 2;
    const monsterY = monsterRect.top - arenaRect.top + monsterRect.height / 2;

    // Epic Haki burst
    createHakiBurst(heroX, heroY, gameState.level);

    // Motion blur effect
    createMotionBlur("heroSprite", { x: 1, y: 0 });

    // Speed lines
    createSpeedLines({ x: 1, y: 0 }, gameState.level);

    setTimeout(() => {
      // Slash arc animation
      createSlashArc(heroX, heroY, monsterX, monsterY, attackType);

      setTimeout(() => {
        // Impact explosion
        createImpactExplosion(monsterX, monsterY, attackType);

        // Hit stop effect
        createHitStop(150);
      }, 200);
    }, 300);
  }
}

function enhancedMonsterAttack(monsterAttack) {
  // Initialize canvas if not already done
  if (!gameState.canvas) {
    initializeCombatCanvas();
  }

  // Get character positions
  const heroSprite = document.getElementById("heroSprite");
  const monsterSprite = document.getElementById("monsterSprite");

  if (heroSprite && monsterSprite) {
    const heroRect = heroSprite.getBoundingClientRect();
    const monsterRect = monsterSprite.getBoundingClientRect();
    const arena = document.getElementById("combatCharacters");
    const arenaRect = arena.getBoundingClientRect();

    const heroX = heroRect.left - arenaRect.left + heroRect.width / 2;
    const heroY = heroRect.top - arenaRect.top + heroRect.height / 2;
    const monsterX = monsterRect.left - arenaRect.left + monsterRect.width / 2;
    const monsterY = monsterRect.top - arenaRect.top + monsterRect.height / 2;

    // Intimidating villain Haki burst (more powerful)
    const villainLevel = Math.min(5, Math.max(2, gameState.level + 1));
    createHakiBurst(monsterX, monsterY, villainLevel, true);

    // Monster motion blur
    createMotionBlur("monsterSprite", { x: -1, y: 0 });

    // Intimidating speed lines
    createSpeedLines({ x: -1, y: 0 }, villainLevel);

    setTimeout(() => {
      // Villain slash arc (more menacing)
      createSlashArc(
        monsterX,
        monsterY,
        heroX,
        heroY,
        monsterAttack.name,
        true
      );

      setTimeout(() => {
        // Powerful impact explosion
        createImpactExplosion(heroX, heroY, monsterAttack.name, true);

        // Longer hit stop for villain attacks
        createHitStop(200);
      }, 200);
    }, 300);
  }
}

// ====== SPELL SYSTEM & INVENTORY FUNCTIONS ======

function openInventory() {
  console.log("Opening inventory...");

  // Show inventory opening animation with inventoryopen.jpg
  const modal = document.getElementById("inventoryModal");
  modal.style.display = "flex";

  // Brief flash of inventory opening image
  const inventoryBg = document.querySelector(".inventory-bg");
  const originalSrc = inventoryBg.src;
  inventoryBg.src = "/inventoryopen.jpg";

  setTimeout(() => {
    inventoryBg.src = originalSrc;
    updateSpellDisplay();
  }, 2000);
}

function closeInventory() {
  const modal = document.getElementById("inventoryModal");
  modal.style.display = "none";
}

function updateSpellDisplay() {
  const spellsContainer = document.getElementById("spellsContainer");
  const treasureBox = document.getElementById("treasureBox");

  if (spellsContainer) {
    spellsContainer.innerHTML = "";
  }

  let spellCount = 0;

  // Display acquired spells
  Object.keys(gameState.spells).forEach((spellKey) => {
    const spell = gameState.spells[spellKey];
    if (spell.acquired && !spell.used) {
      spellCount++;
      if (spellsContainer) {
        const spellElement = document.createElement("div");
        spellElement.className = "spell-item";
        spellElement.onclick = () => useSpell(spellKey);

        spellElement.innerHTML = `
          <img src="/${spell.image}" alt="${spell.name}" class="spell-icon">
          <div class="spell-name">${spell.name}</div>
          <div class="spell-description">${spell.description}</div>
        `;

        spellsContainer.appendChild(spellElement);
      }
    }
  });

  // Update spell count in treasure box
  const spellCountElement = document.getElementById("spellCount");
  if (spellCountElement) {
    spellCountElement.textContent = spellCount;
  }

  // Show/hide treasure box based on spell count
  if (treasureBox) {
    treasureBox.style.display = spellCount > 0 ? "block" : "none";
  }

  if (spellsContainer && spellCount === 0) {
    spellsContainer.innerHTML =
      '<div style="color: #d2691e; padding: 20px;">No spells available</div>';
  }
}

function useSpell(spellKey) {
  const spell = gameState.spells[spellKey];

  if (!spell.acquired || spell.used) {
    showCombatMessage("❌ Spell not available!");
    return;
  }

  if (!gameState.combatMode) {
    showCombatMessage("❌ Can only use spells in combat!");
    return;
  }

  // Mark spell as used
  spell.used = true;

  switch (spellKey) {
    case "freeze":
      gameState.spellEffects.freezeAttacksLeft = 3;
      showCombatMessage("🧊 Freeze Spell Used! Monster frozen for 3 attacks!");
      break;

    case "heal":
      const healAmount = Math.floor(gameState.maxHealth * 0.45);
      const manaAmount = Math.floor(gameState.maxMana * 0.45);
      gameState.health = Math.min(
        gameState.maxHealth,
        gameState.health + healAmount
      );
      gameState.mana = Math.min(gameState.maxMana, gameState.mana + manaAmount);
      updateGameUI();
      showCombatMessage(
        `💚 Heal Spell Used! Restored ${healAmount} HP and ${manaAmount} Mana!`
      );
      break;

    case "protection":
      gameState.spellEffects.protectionAttacksLeft = 3;
      showCombatMessage("🛡️ Protection Spell Used! Next 3 attacks blocked!");
      break;
  }

  updateSpellDisplay();
  closeInventory();

  // Regenerate attack buttons to reflect spell usage
  if (gameState.combatMode) {
    generateAttackButtons();
  }
}

function awardSpell(level) {
  let spellAwarded = null;

  switch (level) {
    case 1:
      if (!gameState.spells.freeze.acquired) {
        gameState.spells.freeze.acquired = true;
        spellAwarded = "freeze";
      }
      break;
    case 2:
      if (!gameState.spells.heal.acquired) {
        gameState.spells.heal.acquired = true;
        spellAwarded = "heal";
      }
      break;
    case 3:
      if (!gameState.spells.protection.acquired) {
        gameState.spells.protection.acquired = true;
        spellAwarded = "protection";
      }
      break;
  }

  if (spellAwarded) {
    const spell = gameState.spells[spellAwarded];
    showCombatMessage(`🎉 ${spell.name} Acquired! Check your inventory!`);
    updateSpellDisplay();

    // Show spell acquisition animation
    setTimeout(() => {
      showSpellAcquisitionAnimation(spell);
    }, 1000);
  }
}

function showSpellAcquisitionAnimation(spell) {
  // Create temporary spell display
  const spellDisplay = document.createElement("div");
  spellDisplay.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 1001;
    background: rgba(44, 24, 16, 0.95);
    border: 3px solid #8b4513;
    border-radius: 15px;
    padding: 30px;
    text-align: center;
    animation: spellAcquire 3s ease-in-out;
  `;

  spellDisplay.innerHTML = `
    <img src="/${spell.image}" alt="${spell.name}" style="width: 80px; height: 80px; border-radius: 10px;">
    <h2 style="color: #f4e6d3; margin: 15px 0 5px 0;">You have defeated the monster and acquired ${spell.name}!</h2>
    <p style="color: #d2691e; margin: 0;">${spell.description}</p>
  `;

  document.body.appendChild(spellDisplay);

  // Add CSS animation
  const style = document.createElement("style");
  style.textContent = `
    @keyframes spellAcquire {
      0% { opacity: 0; transform: translate(-50%, -50%) scale(0.5); }
      20% { opacity: 1; transform: translate(-50%, -50%) scale(1.1); }
      80% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
    }
  `;
  document.head.appendChild(style);

  setTimeout(() => {
    document.body.removeChild(spellDisplay);
    document.head.removeChild(style);
  }, 3000);
}

function resetSpells() {
  // Reset all spells when starting from level 1
  Object.keys(gameState.spells).forEach((spellKey) => {
    gameState.spells[spellKey].acquired = false;
    gameState.spells[spellKey].used = false;
  });

  gameState.spellEffects.freezeAttacksLeft = 0;
  gameState.spellEffects.protectionAttacksLeft = 0;

  updateSpellDisplay();
}

// ==================== LEADERBOARD INTEGRATION ====================

async function updateLeaderboard() {
  /**
   * Update player score in the leaderboard database
   */
  console.log("🏆 Updating leaderboard...");

  // Check if player name is valid
  if (!gameState.playerName || gameState.playerName === "Adventurer") {
    console.warn("No valid player name found, checking currentUser...");
    const userSession = localStorage.getItem("currentUser");
    if (userSession) {
      const currentUser = JSON.parse(userSession);
      gameState.playerName = currentUser.username;
      console.log(
        "Updated player name from currentUser:",
        gameState.playerName
      );
    } else {
      console.error("No authenticated user found, skipping leaderboard update");
      return;
    }
  }

  console.log(
    "Player:",
    gameState.playerName,
    "Level:",
    gameState.level,
    "Score:",
    gameState.score
  );

  try {
    const requestData = {
      username: gameState.playerName,
      level: gameState.level,
      score: gameState.score,
      timeTaken: Math.floor((Date.now() - gameState.startTime) / 1000), // Convert to seconds
      completed: true,
    };

    console.log("Sending leaderboard data:", requestData);

    const response = await fetch("/api/leaderboard/update", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestData),
    });

    console.log("Response status:", response.status);
    const data = await response.json();
    console.log("Response data:", data);

    if (data.success) {
      console.log("Leaderboard updated successfully!");

      // Show a brief notification
      showLeaderboardNotification("Score submitted to leaderboard!");
    } else {
      console.error("Failed to update leaderboard:", data.error);
      showLeaderboardNotification(
        "Failed to update leaderboard: " + data.error
      );
    }
  } catch (error) {
    console.error("Error updating leaderboard:", error);
    showLeaderboardNotification("Error updating leaderboard: " + error.message);
  }
}

function showLeaderboardNotification(message) {
  /**
   * Show a brief notification about leaderboard update
   */
  const notification = document.createElement("div");
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: -300px;
    background: linear-gradient(135deg, #2c1810, #8b4513);
    color: #f4e6d3;
    padding: 15px 20px;
    border-radius: 10px;
    border: 2px solid #d2691e;
    font-family: 'Cinzel', serif;
    font-size: 14px;
    z-index: 10000;
    transition: right 0.3s ease-in-out;
    box-shadow: 0 4px 15px rgba(139, 69, 19, 0.3);
  `;

  notification.textContent = message;
  document.body.appendChild(notification);

  // Slide in
  setTimeout(() => {
    notification.style.right = "20px";
  }, 100);

  // Slide out after 3 seconds
  setTimeout(() => {
    notification.style.right = "-300px";
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 300);
  }, 3000);
}
