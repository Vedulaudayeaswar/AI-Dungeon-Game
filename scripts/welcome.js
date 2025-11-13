// Welcome Page JavaScript
document.addEventListener("DOMContentLoaded", function () {
  initializeMagicalEffects();
  addScrollEffects();
  initializeVideo();
});

function initializeVideo() {
  const video = document.getElementById("introVideo");

  if (video) {
    // Unmute the video after a short delay to allow autoplay
    setTimeout(() => {
      video.muted = false;
      video.volume = 0.7; // Set volume to 70%
    }, 100);

    // When video ends, pause it on the last frame
    video.addEventListener("ended", function () {
      this.pause();
      // Optional: fade out the video overlay slightly
      const overlay = document.querySelector(".video-overlay");
      if (overlay) {
        overlay.style.background = "rgba(0, 0, 0, 0.4)";
      }
    });

    // Handle video load errors
    video.addEventListener("error", function () {
      console.error("Error loading intro video");
      // Fallback: show static background
      document.querySelector(".video-section").style.background =
        "linear-gradient(180deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)";
    });

    // Play the video with audio
    video.play().catch((err) => {
      console.log(
        "Autoplay with audio blocked. Video will play muted initially."
      );
      // Most browsers block autoplay with audio, so we start muted
      video.muted = true;
      video.play();

      // Add a click listener to unmute when user interacts
      document.addEventListener(
        "click",
        function unmute() {
          video.muted = false;
          video.volume = 0.7;
          document.removeEventListener("click", unmute);
        },
        { once: true }
      );
    });
  }
}

function initializeMagicalEffects() {
  createFloatingParticles();
  addMagicalGlowToText();
  animateStars();
  initializeCrystalBall();
}

function createFloatingParticles() {
  const particlesContainer = document.querySelector(".floating-particles");
  if (!particlesContainer) return;

  for (let i = 0; i < 20; i++) {
    const particle = document.createElement("div");
    particle.className = "particle";
    particle.style.left = Math.random() * 100 + "%";
    particle.style.animationDelay = Math.random() * 5 + "s";
    particle.style.animationDuration = Math.random() * 3 + 2 + "s";
    particlesContainer.appendChild(particle);
  }
}

function addMagicalGlowToText() {
  const words = document.querySelectorAll(".word");
  words.forEach((word, index) => {
    word.style.animationDelay = index * 0.3 + "s";
    word.addEventListener("mouseenter", function () {
      this.style.textShadow = "0 0 20px #4CAF50, 0 0 40px #4CAF50";
    });
    word.addEventListener("mouseleave", function () {
      this.style.textShadow = "0 0 10px rgba(76, 175, 80, 0.3)";
    });
  });
}

function animateStars() {
  const stars = document.querySelector(".stars");
  if (!stars) return;

  setInterval(() => {
    const opacity = 0.3 + Math.random() * 0.7;
    stars.style.opacity = opacity;
  }, 2000);
}

function addScrollEffects() {
  const scrollHint = document.querySelector(".scroll-hint");
  const aboutSection = document.querySelector(".about-section");

  if (scrollHint && aboutSection) {
    scrollHint.addEventListener("click", () => {
      aboutSection.scrollIntoView({ behavior: "smooth" });
    });
  }

  // Add parallax effect on scroll
  window.addEventListener("scroll", () => {
    const scrolled = window.pageYOffset;
    const background = document.querySelector(".magical-background");
    if (background) {
      background.style.transform = `translateY(${scrolled * 0.5}px)`;
    }
  });
}

function initializeCrystalBall() {
  const crystalBall = document.querySelector(".crystal-ball");
  if (!crystalBall) return;

  crystalBall.addEventListener("mouseenter", function () {
    this.style.transform = "scale(1.1) rotateY(10deg)";
  });

  crystalBall.addEventListener("mouseleave", function () {
    this.style.transform = "scale(1) rotateY(0deg)";
  });

  // Add magical sparkle effect
  setInterval(() => {
    const sparkle = document.createElement("div");
    sparkle.className = "sparkle";
    sparkle.style.left = Math.random() * 100 + "%";
    sparkle.style.top = Math.random() * 100 + "%";
    crystalBall.appendChild(sparkle);

    setTimeout(() => {
      sparkle.remove();
    }, 1000);
  }, 3000);
}

// FIXED: Navigation functions with correct routes
function startAdventure() {
  // Add magical transition effect
  document.body.style.transition = "opacity 0.5s ease-in-out";
  document.body.style.opacity = "0";

  setTimeout(() => {
    // Navigate to auth page (correct route)
    window.location.href = "/auth";
  }, 500);
}

function showAbout() {
  const aboutSection = document.getElementById("aboutSection");
  if (aboutSection) {
    aboutSection.scrollIntoView({ behavior: "smooth" });
  }
}

function proceedToLogin() {
  // Add magical transition effect
  document.body.style.transition = "opacity 0.5s ease-in-out";
  document.body.style.opacity = "0";

  setTimeout(() => {
    // Navigate to auth page (correct route)
    window.location.href = "/auth";
  }, 500);
}

// Add magical button effects
document.addEventListener("DOMContentLoaded", function () {
  const magicalButtons = document.querySelectorAll(".magical-btn");

  magicalButtons.forEach((button) => {
    button.addEventListener("mouseenter", function () {
      this.style.transform = "translateY(-3px)";
      this.style.boxShadow = "0 10px 25px rgba(76, 175, 80, 0.4)";
    });

    button.addEventListener("mouseleave", function () {
      this.style.transform = "translateY(0)";
      this.style.boxShadow = "0 5px 15px rgba(76, 175, 80, 0.2)";
    });

    button.addEventListener("click", function () {
      // Create ripple effect
      const ripple = document.createElement("span");
      ripple.className = "ripple";
      this.appendChild(ripple);

      setTimeout(() => {
        ripple.remove();
      }, 600);
    });
  });
});
