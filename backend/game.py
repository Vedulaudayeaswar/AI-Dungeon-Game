import os
import json
from flask import Flask, request, jsonify, render_template, send_from_directory
from flask_cors import CORS
import google.generativeai as genai
from dotenv import load_dotenv
import random
import psycopg2
from psycopg2.extras import RealDictCursor
from datetime import datetime
import hashlib
import threading
import time
import requests
from PIL import Image
import io
import base64
import numpy as np
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail
import pyttsx3
import tempfile

# Initialize globals
RECOMMENDER_AVAILABLE = False
attack_recommender = None

# Terrifying Voice Narrator for Game
class TerrifyingNarrator:
    """Dark, ominous voice narrator for game dialogue"""
    def __init__(self):
        self.tts_engine = None
        self.voice_lock = threading.Lock()
        self.initialize_voice()
    
    def initialize_voice(self):
        """Initialize pyttsx3 with deep, terrifying male voice"""
        try:
            self.tts_engine = pyttsx3.init()
            
            # Get all available voices
            voices = self.tts_engine.getProperty('voices')
            
            # Try to find a deep male voice (prefer David, Mark, or any male voice)
            male_voice = None
            for voice in voices:
                voice_name_lower = voice.name.lower()
                # Prioritize deep male voices
                if any(keyword in voice_name_lower for keyword in ['david', 'mark', 'male']):
                    male_voice = voice.id
                    print(f"🎙️ Selected terrifying voice: {voice.name}")
                    break
            
            # If no specific male voice found, use first male-like voice
            if not male_voice:
                for voice in voices:
                    if 'female' not in voice.name.lower() and 'zira' not in voice.name.lower():
                        male_voice = voice.id
                        print(f"🎙️ Using voice: {voice.name}")
                        break
            
            if male_voice:
                self.tts_engine.setProperty('voice', male_voice)
            
            # Set rate to be slower and more ominous (100-150 is very slow and creepy)
            self.tts_engine.setProperty('rate', 140)  # Slow, deliberate speech
            
            # Set volume to maximum for impact
            self.tts_engine.setProperty('volume', 1.0)
            
            print("✅ Terrifying narrator voice initialized successfully!")
            
        except Exception as e:
            print(f"⚠️ Voice initialization error: {e}")
            self.tts_engine = None
    
    def generate_audio(self, text):
        """Generate terrifying audio from text and return as base64"""
        if not self.tts_engine:
            return None
        
        try:
            with self.voice_lock:
                # Create temporary WAV file
                with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as temp_file:
                    temp_filename = temp_file.name
                
                # Generate speech to file
                self.tts_engine.save_to_file(text, temp_filename)
                self.tts_engine.runAndWait()
                
                # Read the audio file and convert to base64
                with open(temp_filename, 'rb') as audio_file:
                    audio_data = audio_file.read()
                    audio_base64 = base64.b64encode(audio_data).decode('utf-8')
                
                # Clean up temporary file
                os.unlink(temp_filename)
                
                return audio_base64
                
        except Exception as e:
            print(f"❌ Audio generation error: {e}")
            return None

# Initialize terrifying narrator
terrifying_narrator = TerrifyingNarrator()

# Import the stacked autoencoder recommender
try:
    from stackedautoencoders import initialize_recommender, get_attack_recommendation
    RECOMMENDER_AVAILABLE = True
    print("Loading stacked autoencoder attack recommender...")
    attack_recommender = initialize_recommender()
    print("Attack recommender initialized successfully!")
except ImportError as e:
    print(f"Warning: Could not load attack recommender: {e}")
    RECOMMENDER_AVAILABLE = False
    attack_recommender = None

# Load environment variables
current_dir = os.path.dirname(os.path.abspath(__file__))
env_path = os.path.join(current_dir, '.env')
if os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path)
    print(f"Loaded .env file from: {env_path}")
else:
    load_dotenv()
    print("Attempted to load .env file from default locations")

# Image Generation System (Hugging Face API - Free Tier)
class ImageGenerator:
    def __init__(self):
        self.generation_lock = threading.Lock()
        self.hf_api_token = os.getenv('HF_API_TOKEN')  # Hugging Face API token from .env
        
        # Show HuggingFace token status
        print(f"🔑 HuggingFace API: {'✅ Token Loaded' if self.hf_api_token else '❌ NOT FOUND'}")
        
        # Comic style settings for prompts
        self.comic_style = "Comic Style, Comic Art, Mythic Illustration"
        
        self.level_themes = {
            1: "Mystical forest with ancient trees and glowing mushrooms",
            2: "Dark cave with crystal formations and underground streams", 
            3: "Magical academy with floating books and spell circles",
            4: "Cursed graveyard with ghostly mists and ancient tombstones",
            5: "Epic demon realm with lava flows and dark towers"
        }
        self.combat_arenas = {
            1: "Forest clearing with mystical energy swirls, magical combat arena",
            2: "Underground crystal cavern battle arena with glowing gems",
            3: "Academy dueling chamber with magical barriers and spell effects",
            4: "Haunted graveyard battlefield with spectral energies",
            5: "Demonic realm colosseum with lava pits and dark magic"
        }
        
        # Validate token on initialization
        self._validate_token()
        
    def _validate_token(self):
        """Validate the HF API token"""
        if not self.hf_api_token or self.hf_api_token == "your_huggingface_token_here":
            print("❌ ERROR: No valid Hugging Face API token found!")
            print("Please set HF_API_TOKEN in your .env file")
            return False
        
        print(f"✅ HF Token loaded: {self.hf_api_token[:10]}...{self.hf_api_token[-10:]}")
        print(f"🎨 Using SDXL on HuggingFace Router (NEW endpoint, FREE)")
        return True
        
    def generate_story_image(self, narrator_text, level, scene_number):
        """Generate comic-style image for story content using HF API with fine-tuned model"""
        try:
            # Create a descriptive prompt for the image
            level_theme = self.level_themes.get(level, "fantasy adventure")
            
            # Create prompt with Comic Style trigger words from fine-tuned model
            clean_text = narrator_text.replace("🧙‍♂️", "wizard").replace("⚔️", "sword").replace("✨", "magic")
            
            # Optimized prompt for Comic-SDXL-LoRA with trigger words
            prompt = f"Comic Style, Comic Art, Mythic Illustration, {level_theme}, {clean_text[:70]}, dramatic fantasy scene, vibrant colors, expressive shading, detailed comic book art, epic atmosphere, no text, no watermark"
            
            print(f"🎨 Generating story image for Level {level}, Scene {scene_number}")
            print(f"📝 Prompt: {prompt[:100]}...")
            
            # Generate image using HF API with fine-tuned model
            image_url = self._generate_hf_image(prompt, f"story_L{level}_S{scene_number}")
            
            if image_url:
                print(f"✅ Generated scene image: {image_url}")
                return image_url
            else:
                print(f"❌ Image generation failed - using placeholder")
                return f"https://via.placeholder.com/512x512/2D5F3F/FFFFFF?text=Level+{level}+Scene+{scene_number}"
            
        except Exception as e:
            print(f"❌ Story image generation failed: {e}")
            return f"https://via.placeholder.com/512x512/2D5F3F/FFFFFF?text=Error+L{level}S{scene_number}"
            
    
    def generate_combat_image(self, monster_name, level):
        """Generate combat arena image using HF API with fine-tuned model"""
        try:
            # Create combat arena description
            arena_theme = self.combat_arenas.get(level, "epic fantasy battle arena")
            
            # Optimized arena prompt for Comic-SDXL-LoRA with trigger words
            prompt = f"Comic Style, Comic Art, Mythic Illustration, {arena_theme}, epic fantasy combat background, dramatic composition, vibrant colors, expressive comic book shading, atmospheric lighting, detailed arena, no characters, no text, no watermark"
            
            print(f"🏟️ Generating combat arena for: {monster_name}")
            print(f"📝 Prompt: {prompt[:100]}...")
            
            # Generate image using HF API with fine-tuned model
            image_url = self._generate_hf_image(prompt, f"combat_L{level}_{monster_name}")
            
            if image_url:
                print(f"✅ Generated combat arena: {image_url}")
                return image_url
            else:
                print(f"❌ Image generation failed for combat arena!")
                return f"https://via.placeholder.com/512x512/8B0000/FFFFFF?text=Arena+L{level}"
            
        except Exception as e:
            print(f"❌ Combat image generation failed: {e}")
            return f"https://via.placeholder.com/512x512/8B0000/FFFFFF?text=Combat+Error"
    
    
    def _generate_hf_image(self, prompt, filename_prefix):
        """Generate image using HuggingFace (free tier)"""
        
        print(f"🎨 Using HuggingFace router (FREE) for image generation")
        
        # Use HuggingFace directly (free and reliable)
        if self.hf_api_token:
            result = self._try_huggingface(prompt, filename_prefix)
            if result:
                return result
            else:
                print(f"❌ HuggingFace generation failed")
        else:
            print(f"❌ No HuggingFace token found")
        
        print("❌ All image generation providers failed")
        return None
    
    def _try_replicate(self, prompt, filename_prefix):
        """Try Replicate API with your LoRA"""
        try:
            headers = {
                "Authorization": f"Token {self.replicate_token}",
                "Content-Type": "application/json"
            }
            
            print(f"🎨 Trying Replicate with your LoRA: {self.model}")
            
            # Enhanced prompt with LoRA triggers
            enhanced_prompt = f"Comic Style, Comic Art, Mythic Illustration, {prompt}"
            
            # Use SDXL with LoRA on Replicate
            payload = {
                "version": "39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",  # SDXL
                "input": {
                    "prompt": enhanced_prompt,
                    "width": 1024,
                    "height": 1024,
                    "num_inference_steps": 30,
                    "guidance_scale": 7.5,
                    "lora_scale": 1.0,
                    "lora_weights": f"https://huggingface.co/{self.model}/resolve/main/{self.lora_path}"
                }
            }
            
            response = requests.post(
                "https://api.replicate.com/v1/predictions",
                headers=headers,
                json=payload,
                timeout=120
            )
            
            if response.status_code == 201:
                prediction = response.json()
                prediction_url = prediction.get('urls', {}).get('get')
                
                # Poll for result
                for _ in range(60):  # Wait up to 60 seconds
                    time.sleep(1)
                    check_response = requests.get(prediction_url, headers=headers)
                    if check_response.status_code == 200:
                        result = check_response.json()
                        if result['status'] == 'succeeded':
                            image_url = result['output'][0] if isinstance(result['output'], list) else result['output']
                            
                            # Download image
                            img_response = requests.get(image_url, timeout=30)
                            if img_response.status_code == 200:
                                filename = f"{filename_prefix}_{int(time.time())}.png"
                                filepath = os.path.join("../static/generated_images", filename)
                                os.makedirs(os.path.dirname(filepath), exist_ok=True)
                                
                                with open(filepath, 'wb') as f:
                                    f.write(img_response.content)
                                
                                print(f"✅ Replicate SUCCESS! Generated with your LoRA!")
                                return f"/static/generated_images/{filename}"
                        elif result['status'] == 'failed':
                            print(f"❌ Replicate failed: {result.get('error')}")
                            break
            else:
                print(f"❌ Replicate request failed: {response.status_code}")
        
        except Exception as e:
            print(f"❌ Replicate error: {e}")
        
        return None
    
    def _try_falai(self, prompt, filename_prefix):
        """Try fal-ai with your LoRA"""
        try:
            headers = {
                "Authorization": f"Key {self.fal_key}",
                "Content-Type": "application/json"
            }
            
            print(f"🎨 Trying fal-ai with your LoRA: {self.model}")
            enhanced_prompt = f"Comic Style, Comic Art, Mythic Illustration, {prompt}"
            
            payload = {
                "prompt": enhanced_prompt,
                "image_size": "square_hd",
                "num_inference_steps": 30,
                "guidance_scale": 7.5,
                "num_images": 1,
                "enable_safety_checker": False,
                "loras": [{
                    "path": f"https://huggingface.co/{self.model}/resolve/main/{self.lora_path}",
                    "scale": 1.0
                }]
            }
            
            response = requests.post("https://fal.run/fal-ai/fast-sdxl", headers=headers, json=payload, timeout=120)
            
            if response.status_code == 200:
                result = response.json()
                if 'images' in result and len(result['images']) > 0:
                    image_url_remote = result['images'][0]['url']
                    img_response = requests.get(image_url_remote, timeout=30)
                    
                    if img_response.status_code == 200:
                        filename = f"{filename_prefix}_{int(time.time())}.png"
                        filepath = os.path.join("../static/generated_images", filename)
                        os.makedirs(os.path.dirname(filepath), exist_ok=True)
                        
                        with open(filepath, 'wb') as f:
                            f.write(img_response.content)
                        
                        print(f"✅ fal-ai SUCCESS! Generated with your LoRA!")
                        return f"/static/generated_images/{filename}"
            else:
                print(f"❌ fal-ai failed ({response.status_code}): {response.text[:200]}")
        
        except Exception as e:
            print(f"❌ fal-ai error: {e}")
        
        return None
    
    def _try_huggingface(self, prompt, filename_prefix):
        """Use SDXL with new HuggingFace router endpoint"""
        try:
            headers = {
                "Authorization": f"Bearer {self.hf_api_token}",
                "Content-Type": "application/json"
            }
            
            print(f"🎨 Trying SDXL on HuggingFace Router (NEW endpoint)")
            
            # Enhanced prompt with comic style
            enhanced_prompt = f"comic art style, {prompt}, vibrant colors, bold outlines, detailed comic book illustration, expressive characters, dynamic composition, professional comic artwork"
            
            payload = {
                "inputs": enhanced_prompt,
                "parameters": {
                    "num_inference_steps": 25,
                    "guidance_scale": 7.5
                }
            }
            
            # Use NEW router endpoint with SDXL
            response = requests.post(
                "https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-xl-base-1.0",
                headers=headers,
                json=payload,
                timeout=120
            )
            
            if response.status_code == 200:
                content_type = response.headers.get('content-type', '')
                if 'image' in content_type:
                    filename = f"{filename_prefix}_{int(time.time())}.png"
                    filepath = os.path.join("../static/generated_images", filename)
                    os.makedirs(os.path.dirname(filepath), exist_ok=True)
                    
                    with open(filepath, 'wb') as f:
                        f.write(response.content)
                    
                    print(f"✅ HuggingFace SUCCESS! Comic-style image generated!")
                    return f"/static/generated_images/{filename}"
                else:
                    print(f"⚠️ Received non-image response: {content_type}")
            elif response.status_code == 503:
                print(f"⏳ Model loading, retrying in 10s...")
                time.sleep(10)
                response = requests.post(
                    "https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-xl-base-1.0",
                    headers=headers,
                    json=payload,
                    timeout=120
                )
                if response.status_code == 200 and 'image' in response.headers.get('content-type', ''):
                    filename = f"{filename_prefix}_{int(time.time())}.png"
                    filepath = os.path.join("../static/generated_images", filename)
                    os.makedirs(os.path.dirname(filepath), exist_ok=True)
                    with open(filepath, 'wb') as f:
                        f.write(response.content)
                    print(f"✅ HuggingFace SUCCESS after retry!")
                    return f"/static/generated_images/{filename}"
            else:
                print(f"❌ HuggingFace failed ({response.status_code}): {response.text[:200]}")
        
        except Exception as e:
            print(f"❌ HuggingFace error: {e}")
        
        return None

# Initialize image generator
image_generator = ImageGenerator()

print("🎨 Image generation system initialized with Comic-SDXL-LoRA via multiple providers!")

app = Flask(__name__, 
           template_folder='../',  
           static_folder='../')    
CORS(app)  

# Configure Gemini API
genai.configure(api_key=os.getenv('GEMINI_API_KEY'))

# Database configuration
DATABASE_URL = "postgresql://neondb_owner:npg_uY8Jk6aGbyxV@ep-proud-dream-a1canzlr-pooler.ap-southeast-1.aws.neon.tech/Dungeon_game?sslmode=require&channel_binding=require"

def get_db_connection():
    """Get database connection"""
    try:
        conn = psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor)
        return conn
    except Exception as e:
        print(f"Database connection error: {e}")
        return None

def initialize_database():
    """Initialize database tables"""
    conn = get_db_connection()
    if conn:
        try:
            cursor = conn.cursor()
            
            # Create players table if not exists
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS players (
                    id SERIAL PRIMARY KEY,
                    username VARCHAR(255) UNIQUE NOT NULL,
                    email VARCHAR(255),
                    password_hash VARCHAR(255) NOT NULL,
                    total_score INTEGER DEFAULT 0,
                    levels_completed INTEGER DEFAULT 0,
                    highest_level INTEGER DEFAULT 0,
                    total_time_played INTEGER DEFAULT 0,
                    games_played INTEGER DEFAULT 0,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            
            # Create game_sessions table if not exists
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS game_sessions (
                    id SERIAL PRIMARY KEY,
                    player_id INTEGER REFERENCES players(id),
                    level_number INTEGER NOT NULL,
                    score INTEGER DEFAULT 0,
                    time_taken INTEGER DEFAULT 0,
                    completed BOOLEAN DEFAULT FALSE,
                    session_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            
            # Create indexes for better performance
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_players_username ON players(username);")
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_players_total_score ON players(total_score DESC);")
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_game_sessions_player_id ON game_sessions(player_id);")
            
            conn.commit()
            print("Database tables initialized successfully!")
            
        except Exception as e:
            print(f"Database initialization error: {e}")
            conn.rollback()
        finally:
            cursor.close()
            conn.close()

# Initialize database on startup
initialize_database()

class LevelGraph:
    def __init__(self):
        self.graph = {
            1: [2, 3],      # Level 1 can lead to Level 2 or 3
            2: [4],         # Level 2 leads to Level 4
            3: [4, 5],      # Level 3 can lead to Level 4 or 5
            4: [5],         # Level 4 leads to Level 5
            5: []           # Level 5 is the final level
        }
        
        # Level prerequisites (reverse mapping)
        self.prerequisites = {
            1: [],          # Level 1 has no prerequisites
            2: [1],         # Level 2 requires Level 1
            3: [1],         # Level 3 requires Level 1
            4: [2, 3],      # Level 4 requires Level 2 OR Level 3
            5: [3, 4]       # Level 5 requires Level 3 OR Level 4
        }
    
    def get_available_levels(self, completed_levels):
        """Get list of levels that can be played - ALL LEVELS UNLOCKED"""
        # Return all levels 1-5 as available regardless of completion status
        return [1, 2, 3, 4, 5]
    
    def get_next_levels(self, current_level):
        """Get possible next levels from current level"""
        return self.graph.get(current_level, [])

class CombatSystem:
    def __init__(self):
        # Monster definitions with stats and attack patterns
        self.monsters = {
            1: {
                'name': 'Goblin',
                'hp': 100,
                'max_hp': 100,
                'attacks': [{'name': 'Infinite Arrow', 'damage': 15, 'effect': 'poison', 'poison_damage': 5}],
                'weaknesses': ['fire', 'thunder'],
                'resistances': [],
                'description': 'A cunning goblin archer with poisoned arrows',
                'sprite': 'goblin.png'
            },
            2: {
                'name': 'Big Snake',
                'hp': 150,
                'max_hp': 150,
                'attacks': [
                    {'name': 'Ice Fang', 'damage': 20, 'effect': 'freeze'},
                    {'name': 'Poison Bite', 'damage': 18, 'effect': 'poison', 'poison_damage': 8}
                ],
                'weaknesses': ['thunder', 'fire'],
                'resistances': ['ice'],
                'description': 'A massive serpent with icy venom',
                'sprite': 'snake.png'
            },
            3: {
                'name': 'Ant King Beru',
                'hp': 200,
                'max_hp': 200,
                'attacks': [
                    {'name': 'Area Fire', 'damage': 25, 'effect': 'burn'},
                    {'name': 'Water Surge', 'damage': 22, 'effect': 'splash'},
                    {'name': 'Ice Storm', 'damage': 24, 'effect': 'freeze'},
                    {'name': 'Thunder Strike', 'damage': 28, 'effect': 'shock'}
                ],
                'weaknesses': ['deep_forest'],
                'resistances': ['fire', 'water', 'ice', 'thunder'],
                'description': 'A colossal ant king with elemental powers',
                'sprite': 'antkingberu.png'
            },
            4: {
                'name': 'Lower Demon Baboys',
                'hp': 250,
                'max_hp': 250,
                'attacks': [
                    {'name': 'Strong Fireball', 'damage': 30, 'effect': 'burn'},
                    {'name': 'Water Torrent', 'damage': 25, 'effect': 'splash'},
                    {'name': 'Life Drain', 'damage': 22, 'effect': 'hp_steal', 'heal_amount': 15}
                ],
                'weaknesses': ['holy', 'light'],
                'resistances': ['fire', 'dark'],
                'description': 'A demonic entity from the lower realms',
                'sprite': 'baboys demon.png'
            },
            5: {
                'name': 'Ravanasor',
                'hp': 350,
                'max_hp': 350,
                'attacks': [
                    {'name': 'Inferno Blast', 'damage': 35, 'effect': 'burn'},
                    {'name': 'Tsunami Wave', 'damage': 32, 'effect': 'splash'},
                    {'name': 'Absolute Zero', 'damage': 34, 'effect': 'freeze'},
                    {'name': 'Forest Wrath', 'damage': 33, 'effect': 'entangle'},
                    {'name': 'Lightning Storm', 'damage': 38, 'effect': 'shock'},
                    {'name': 'Wind Cutter', 'damage': 30, 'effect': 'slash'}
                ],
                'weaknesses': [],
                'resistances': ['fire', 'water', 'ice', 'thunder', 'wind'],
                'description': 'The ten-headed demon lord with ultimate power',
                'sprite': 'ravanasur.png'
            }
        }
        
        # Hero attack definitions (increased by 5%)
        self.hero_attacks = {
            'fire': {'name': 'Fire', 'damage': 42, 'uses': 1, 'effect': 'burn'},
            'water': {'name': 'Water', 'damage': 37, 'uses': 1, 'effect': 'splash'},
            'ice': {'name': 'Ice', 'damage': 40, 'uses': 1, 'effect': 'freeze'},
            'deep_forest': {'name': 'Deep Forest Emergence', 'damage': 63, 'uses': 1, 'effect': 'nature'},
            'thunder': {'name': 'Thunder', 'damage': 44, 'uses': 1, 'effect': 'shock'},
            'wind': {'name': 'Wind', 'damage': 38, 'uses': 1, 'effect': 'gust'}
        }
    
    def calculate_damage(self, attack_type, target_monster):
        """Calculate damage based on attack type and monster weaknesses/resistances"""
        base_damage = self.hero_attacks[attack_type]['damage']
        monster = self.monsters[target_monster]
        
        # Apply weakness multiplier
        if attack_type in monster['weaknesses']:
            return int(base_damage * 1.5)  # 50% more damage
        
        # Apply resistance reduction
        if attack_type in monster['resistances']:
            return int(base_damage * 0.7)  # 30% less damage
        
        return base_damage
    
    def calculate_monster_damage(self, monster_attack, difficulty="medium"):
        """Calculate monster damage based on difficulty"""
        base_damage = monster_attack.get('damage', 20)
        
        # Apply difficulty scaling for monster attacks
        if difficulty == "easy":
            return base_damage  # Normal damage
        elif difficulty == "medium":
            return int(base_damage * 1.025)  # +2.5% damage
        elif difficulty == "hard":
            return int(base_damage * 1.05)   # +5% damage
        
        return base_damage
    
    def get_monster_attack(self, level):
        """Get a random attack from the monster for this level"""
        monster = self.monsters[level]
        return random.choice(monster['attacks'])

class GameAgent:
    def __init__(self):
        # Dynamic Gemini model detection and initialization - Prioritize quota-efficient models
        try:
            # Get list of available models
            available_models = []
            for model in genai.list_models():
                if 'generateContent' in model.supported_generation_methods:
                    available_models.append(model.name)
            
            print(f"Available models found: {available_models}")
            
            # Use Flash models for higher quota (Pro models have lower limits)
            preferred_models = [
                'models/gemini-2.5-flash',            # BEST: Fast & high quality with generous quota
                'models/gemini-2.0-flash',            # Backup: Ultra-fast with high quota
                'models/gemini-flash-latest',         # Generic latest flash
                'models/gemini-2.5-pro',              # Pro model (lower quota but best quality)
                'models/gemini-2.5-pro-preview-06-05', # Newer Pro preview
                'models/gemini-2.0-pro-exp',          # Experimental Pro 2.0
                'models/gemini-2.0-flash-thinking-exp' # With reasoning
            ]
            
            model_to_use = None
            for preferred in preferred_models:
                if preferred in available_models:
                    model_to_use = preferred
                    break
            
            # If no preferred model found, use first available
            if not model_to_use and available_models:
                model_to_use = available_models[0]
            
            if model_to_use:
                print(f"Trying to use quota-efficient model: {model_to_use}")
                self.model = genai.GenerativeModel(model_to_use)
                print(f"✅ Successfully initialized model: {model_to_use}")
            else:
                print("No Gemini models available for content generation")
                self.model = None
                
        except Exception as e:
            print(f"Failed to initialize Gemini model: {e}")
            # Try fallback with Flash models (higher quota)
            fallback_models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest']
            for fallback_name in fallback_models:
                try:
                    print(f"Trying fallback model: {fallback_name}")
                    self.model = genai.GenerativeModel(fallback_name)
                    print(f"✅ Successfully initialized fallback model: {fallback_name}")
                    break
                except Exception as fallback_error:
                    print(f"Fallback model {fallback_name} failed: {fallback_error}")
                    continue
            else:
                print("⚠️ All model initialization attempts failed - using static content only")
                self.model = None
        
        self.level_graph = LevelGraph()
        self.combat_system = CombatSystem()
        self.game_context = {
            'player_name': '',
            'current_level': 1,
            'difficulty': 'medium',
            'health': 100,
            'score': 0,
            'previous_choices': [],
            'story_progression': [],
            'character_traits': [],
            'dialogue_history': [],
            'combat_mode': False,
            'scene_count': 0,
            'used_attacks': []
        }
        
        self.level_themes = {
            1: {
                'title': 'Whispering Shadows',
                'setting': 'dark ancient chamber with mysterious artifacts',
                'enemies': ['ancient spirits', 'shadow wraiths', 'cursed guardians'],
                'items': ['crystal ball', 'ancient tome', 'magical torch', 'mystical key'],
                'atmosphere': 'mysterious, foreboding, magical'
            },
            2: {
                'title': 'Crystal Caverns',
                'setting': 'luminescent underground caverns with magical crystals',
                'enemies': ['crystal golems', 'cave dwellers', 'elemental spirits'],
                'items': ['glowing crystals', 'underground streams', 'magical formations'],
                'atmosphere': 'mystical, beautiful, dangerous'
            },
            3: {
                'title': 'Flame Guardian\'s Lair',
                'setting': 'fiery chamber with a powerful fire elemental',
                'enemies': ['fire elemental', 'flame sprites', 'lava creatures'],
                'items': ['ancient flames', 'fire artifacts', 'heat-resistant gear'],
                'atmosphere': 'intense, challenging, blazing'
            },
            4: {
                'title': 'Mirror of Souls',
                'setting': 'reflective chamber that shows inner fears and desires',
                'enemies': ['shadow self', 'inner demons', 'psychological challenges'],
                'items': ['soul mirror', 'reflection shards', 'truth crystals'],
                'atmosphere': 'introspective, psychological, transformative'
            },
            5: {
                'title': 'Master\'s Sanctum',
                'setting': 'ethereal realm beyond physical reality',
                'enemies': ['ancient master', 'wisdom trials', 'final challenges'],
                'items': ['wisdom artifacts', 'master\'s tools', 'transcendental objects'],
                'atmosphere': 'wise, final, transcendent'
            }
        }

    def generate_scene(self, level, difficulty, scene_number=0, previous_choice=None):
        """Generate a dynamic scene using Gemini AI with comic book dialogue format"""
        level_info = self.level_themes.get(level, self.level_themes[1])
        
        # Track scene progress and add randomization
        self.game_context['scene_count'] = scene_number
        
        # Add randomization elements to avoid repetition
        import random
        random_seed = random.randint(1, 10000)
        current_time = scene_number + 1
        
        # Check if we should trigger combat - different timing per level
        combat_scene_threshold = {
            1: 2,  # Level 1: combat at scene 3 (0-based index 2)
            2: 3,  # Level 2: combat at scene 4 (0-based index 3)
            3: 3,  # Level 3: combat at scene 4 (0-based index 3)
            4: 4,  # Level 4: combat at scene 5 (0-based index 4)
            5: 4   # Level 5: combat at scene 5 (0-based index 4) - reduced from 5 to 4
        }
        
        threshold = combat_scene_threshold.get(level, 3)
        
        # Reset combat mode if we're at scene 0 for a new level
        if scene_number == 0:
            self.game_context['combat_mode'] = False
            print(f"🎮 New level started - Combat mode reset for Level {level}")
        
        # Check for level-specific combat state
        level_combat_key = f'combat_mode_level_{level}'
        level_combat_triggered = self.game_context.get(level_combat_key, False)
        
        # Debug: Show scene number vs threshold comparison
        print(f"🔍 Combat check: Level {level}, Scene {scene_number} (0-based), Threshold {threshold}, Triggered: {level_combat_triggered}")
        
        if scene_number >= threshold and not level_combat_triggered:
            print(f"🔥 Triggering combat for level {level} at scene {scene_number + 1} (threshold: {threshold})")
            self.game_context[level_combat_key] = True  # Mark combat as triggered for this level
            return self._trigger_combat_scene(level)
        
        prompt = self._create_dynamic_scene_prompt(level_info, difficulty, scene_number, previous_choice, random_seed)
        
        try:
            print(f"Generating scene for Level {level}, Scene {scene_number + 1} with LLM...")
            
            # Check if model is available
            if not self.model:
                print("⚠️ No LLM model available - using enhanced static content")
                return self._get_fallback_scene(level, scene_number)
            
            response = self.model.generate_content(prompt)
            print(f"LLM Response received: {len(response.text)} characters")
            scene_data = self._parse_ai_response(response.text, level, difficulty)
            
            # Verify we got actual LLM content, not fallback
            if 'choices' in scene_data and len(scene_data['choices']) > 0:
                print(f"✅ Successfully generated LLM scene with {len(scene_data.get('dialogue', []))} dialogues")
            else:
                print("⚠️ Scene data incomplete, may have fallen back")
            
            self.game_context['current_level'] = level
            self.game_context['difficulty'] = difficulty
            if previous_choice:
                self.game_context['previous_choices'].append(previous_choice)
                self.game_context['story_progression'].append(f"Scene {scene_number + 1}: {previous_choice}")
            
            # Add dialogue to history
            if 'dialogue' in scene_data:
                self.game_context['dialogue_history'].extend(scene_data['dialogue'])
            
            return scene_data
            
        except Exception as e:
            error_msg = str(e)
            
            # Check if it's a quota error
            if "429" in error_msg or "quota" in error_msg.lower():
                print(f"🚫 Quota exceeded - switching to enhanced static content")
                print(f"Quota error: {error_msg[:200]}...")
                # Temporarily disable the model to avoid repeated quota errors
                self.model = None
            else:
                print(f"❌ Error generating scene: {e}")
            
            print(f"Using enhanced static content for Level {level}, Scene {scene_number}")
            return self._get_fallback_scene(level, scene_number)
    
    def _trigger_combat_scene(self, level):
        """Trigger the combat scene when story reaches the threshold"""
        monster = self.combat_system.monsters[level]
        
        # Set combat mode flag in game context
        self.game_context['combat_mode'] = True
        self.game_context['monster_hp'] = monster['hp']
        self.game_context['hero_hp'] = self.game_context.get('health', 100)
        print(f"🔥 COMBAT TRIGGERED for Level {level}! Fighting {monster['name']}")
        
        # Generate combat arena image
        combat_image = image_generator.generate_combat_image(monster['name'], level)
        
        combat_dialogue = [
            {
                'speaker': 'Narrator',
                'text': f'⚔️ The time for words has passed! A fearsome {monster["name"]} emerges from the shadows, ready to battle!',
                'type': 'narrative',
                'position': 'center'
            },
            {
                'speaker': monster['name'],
                'text': f'🔥 You dare challenge me, foolish mortal? I will crush you with my {monster["attacks"][0]["name"]}!',
                'type': 'character',
                'position': 'left'
            },
            {
                'speaker': 'Hero',
                'text': '⚡ I won\'t back down! My Haki and magic will overcome your darkness!',
                'type': 'character',
                'position': 'right'
            }
        ]
        
        return {
            'dialogue': combat_dialogue,
            'scene_description': f'⚔️ COMBAT BEGINS! Hero vs {monster["name"]}',
            'combat_mode': True,
            'monster': monster,
            'level': level,
            'hero_hp': self.game_context.get('health', 100),
            'monster_hp': monster['hp'],
            'image': combat_image,  # Generated combat arena image
            'choices': [
                {
                    'text': '⚔️ Enter Combat Arena!',
                    'consequence': 'enter_combat',
                    'health_change': 0,
                    'score_change': 0,
                    'action': 'start_combat'
                }
            ]
        }

    def _create_dynamic_scene_prompt(self, level_info, difficulty, scene_number, previous_choice, random_seed):
        """Create a highly dynamic prompt that avoids repetition using various storytelling techniques"""
        import random
        random.seed(random_seed)
        
        difficulty_modifiers = {
            'easy': 'more forgiving choices, helpful hints, less severe consequences',
            'medium': 'balanced challenges, moderate consequences, fair difficulty',
            'hard': 'challenging decisions, severe consequences, high stakes'
        }
        
        # Dynamic story progression contexts
        progression_contexts = [
            "as the mystery deepens",
            "with growing tension",
            "as danger approaches", 
            "in this crucial moment",
            "as secrets unfold",
            "with time running out",
            "as power awakens",
            "in the face of destiny"
        ]
        
        # Varied narrative styles
        narrative_styles = [
            "dramatic and intense",
            "mysterious and atmospheric", 
            "action-packed and urgent",
            "thoughtful and introspective",
            "magical and wondrous",
            "dark and foreboding",
            "heroic and inspiring"
        ]
        
        # Dynamic character voice types
        voice_types = [
            "ancient guardian", "wise mentor", "mysterious stranger", "inner conscience",
            "magical entity", "spirit guide", "threatening presence", "helpful ally"
        ]
        
        # Story progression awareness
        story_context = ""
        if self.game_context.get('story_progression'):
            recent_progress = self.game_context['story_progression'][-2:]
            story_context = f"\n**RECENT STORY EVENTS:** {' → '.join(recent_progress)}"
        
        # Choice variety prompts
        choice_variety = [
            "bold action vs careful observation vs magical intuition",
            "direct confrontation vs diplomatic approach vs sneaky bypass", 
            "aggressive advance vs defensive stance vs mystical solution",
            "immediate action vs patient waiting vs creative thinking",
            "physical strength vs mental cunning vs spiritual power"
        ]
        
        selected_progression = random.choice(progression_contexts)
        selected_style = random.choice(narrative_styles)
        selected_voices = random.sample(voice_types, 3)
        selected_variety = random.choice(choice_variety)
        
        # Previous choice impact
        choice_impact = ""
        if previous_choice:
            choice_impact = f"\n**PREVIOUS CHOICE IMPACT:** The hero chose to '{previous_choice}' - show consequences and build upon this decision."
        
        # Unique elements for this specific scene
        unique_elements = [
            f"Unique magical phenomenon #{random_seed % 100}",
            f"Unexpected twist involving {random.choice(level_info['items'])}",
            f"Encounter with {random.choice(level_info['enemies'])} behaving unusually",
            f"Discovery of ancient {random.choice(['artifact', 'inscription', 'portal', 'mechanism'])}",
            f"Manifestation of {random.choice(['elemental', 'spiritual', 'temporal', 'dimensional'])} energy"
        ]
        selected_element = random.choice(unique_elements)

        prompt = f"""
        You are a MASTER STORYTELLER creating Scene #{scene_number + 1} in an epic fantasy adventure. 

        **CRITICAL REQUIREMENTS:**
        1. **SHORT DIALOGUES ONLY** - Maximum 1 sentence per dialogue (10-15 words max)
        2. **PUNCHY AND DIRECT** - Like comic book speech bubbles
        3. **NO LONG DESCRIPTIONS** - Keep it brief and impactful
        4. **AVOID REPETITION** - Create completely NEW content

        **CURRENT CONTEXT:**
        - Location: {level_info['title']} - {level_info['setting']}
        - Atmosphere: {level_info['atmosphere']} 
        - Scene Tone: {selected_style} {selected_progression}
        - Difficulty: {difficulty} ({difficulty_modifiers[difficulty]})
        - Unique Element: {selected_element}
        {story_context}
        {choice_impact}

        **DIALOGUE RULES:**
        - Each dialogue: 10-15 words MAXIMUM
        - Direct and dramatic - like Harry Potter style
        - No long explanations - show, don't tell
        - Create 3-4 quick exchanges

        **CHOICE VARIETY:** {selected_variety}

        **RESPONSE FORMAT (JSON):**
        {{
            "dialogue": [
                {{
                    "speaker": "[Character from: {selected_voices[0]}]",
                    "text": "[Completely unique dialogue that hasn't been used before]",
                    "type": "character",
                    "position": "left"
                }},
                {{
                    "speaker": "Narrator",
                    "text": "[Rich atmospheric description with new details]", 
                    "type": "narrative",
                    "position": "center"
                }},
                {{
                    "speaker": "[Character from: {selected_voices[1]}]",
                    "text": "[Fresh dialogue that reveals new information]",
                    "type": "character", 
                    "position": "right"
                }}
            ],
            "scene_description": "[Brief but unique scene summary]",
            "choices": [
                {{
                    "text": "[{selected_variety.split(' vs ')[0]} approach]",
                    "consequence": "[unique_outcome_1]",
                    "health_change": {random.randint(-15, 10)},
                    "score_change": {random.randint(15, 40)}
                }},
                {{
                    "text": "[{selected_variety.split(' vs ')[1]} approach]", 
                    "consequence": "[unique_outcome_2]",
                    "health_change": {random.randint(-10, 15)},
                    "score_change": {random.randint(10, 35)}
                }},
                {{
                    "text": "[{selected_variety.split(' vs ')[2]} approach]",
                    "consequence": "[unique_outcome_3]", 
                    "health_change": {random.randint(-5, 20)},
                    "score_change": {random.randint(20, 50)}
                }}
            ]
        }}

        **MAKE IT COMPLETELY UNIQUE** - No recycled content! Fresh dialogue, new situations, innovative choices!
        """
        return prompt

    def _parse_ai_response(self, response_text, level, difficulty):
        """Parse and validate AI response"""
        try:
            response_text = response_text.strip()
            if response_text.startswith('```json'):
                response_text = response_text[7:]
            if response_text.endswith('```'):
                response_text = response_text[:-3]
            
            scene_data = json.loads(response_text)
            
            # Validate required fields for comic book format
            if 'dialogue' not in scene_data or 'choices' not in scene_data:
                raise ValueError("Missing required fields")
            
            if len(scene_data['choices']) != 3:
                raise ValueError("Must have exactly 3 choices")
            
            if not isinstance(scene_data['dialogue'], list) or len(scene_data['dialogue']) < 2:
                raise ValueError("Must have at least 2 dialogue entries")
            
            for choice in scene_data['choices']:
                if not all(key in choice for key in ['text', 'consequence', 'health_change', 'score_change']):
                    raise ValueError("Choice missing required fields")
                choice['health_change'] = int(choice['health_change'])
                choice['score_change'] = int(choice['score_change'])
            
            # Validate dialogue format
            for dialogue in scene_data['dialogue']:
                if not all(key in dialogue for key in ['speaker', 'text', 'type']):
                    raise ValueError("Dialogue missing required fields")
                if 'position' not in dialogue:
                    dialogue['position'] = 'center'  # default position
            
            scene_data['level'] = level
            scene_data['difficulty'] = difficulty
            
            # Generate image based on narrator/story content
            narrator_text = ""
            for dialogue in scene_data['dialogue']:
                if dialogue.get('speaker') == 'Narrator' or dialogue.get('type') == 'narrative':
                    narrator_text = dialogue['text']
                    break
            
            # If no narrator text, use scene description or first dialogue
            if not narrator_text:
                narrator_text = scene_data.get('scene_description', '')
                if not narrator_text and scene_data['dialogue']:
                    narrator_text = scene_data['dialogue'][0]['text']
            
            # Generate story image based on LLM content
            scene_number = len(self.game_context.get('story_progression', []))
            scene_data['image'] = image_generator.generate_story_image(narrator_text, level, scene_number)
            
            return scene_data
            
        except (json.JSONDecodeError, ValueError, KeyError) as e:
            print(f"❌ Error parsing AI response: {e}")
            return self._get_fallback_scene(level, 0)

    def _get_scene_image(self, level):
        """Get appropriate image identifier for the level"""
        image_map = {1: 'chamber', 2: 'cavern', 3: 'flames', 4: 'mirror', 5: 'sanctum'}
        return image_map.get(level, 'chamber')

    def _get_fallback_scene(self, level, scene_number):
        """Provide fallback content if AI generation fails"""
        import random
        
        # Add some randomization to fallback scenes to reduce repetition
        rand_variant = random.randint(1, 3)
        
        fallback_scenes = {
            1: {
                'dialogue': [
                    {
                        'speaker': 'Skeletal Guardian',
                        'text': f'WHO DARES ENTER MY DOMAIN? YOU SHALL NOT PASS! (Variant {rand_variant})',
                        'type': 'character',
                        'position': 'left'
                    },
                    {
                        'speaker': 'Narrator',
                        'text': f'Ancient bones rattle as the guardian blocks your path. Torchlight flickers against stone walls. You notice {["mysterious runes", "glowing crystals", "ancient weapons"][rand_variant-1]}.',
                        'type': 'narrative',
                        'position': 'center'
                    },
                    {
                        'speaker': 'Inner Voice',
                        'text': f'You sense {["three possible approaches", "multiple strategies", "various ways forward"][rand_variant-1]} to this skeletal challenge...',
                        'type': 'thought',
                        'position': 'right'
                    }
                ],
                'scene_description': f'A dark chamber with a skeletal guardian - Scene {scene_number + 1}',
                'choices': [
                    {'text': f'Challenge the guardian with {["your weapon", "magical force", "righteous fury"][rand_variant-1]}', 'consequence': 'combat', 'health_change': -10, 'score_change': 25},
                    {'text': f'Attempt to negotiate with {["respectful words", "ancient knowledge", "diplomatic wisdom"][rand_variant-1]}', 'consequence': 'diplomacy', 'health_change': 0, 'score_change': 20},
                    {'text': f'Look for {["another path around", "a hidden passage", "secret way"][rand_variant-1]}', 'consequence': 'stealth', 'health_change': 5, 'score_change': 15}
                ]
            },
            2: {
                'dialogue': [
                    {
                        'speaker': 'Crystal Elemental',
                        'text': f'These crystals... they {["sing with ancient power", "pulse with mysterious energy", "whisper forgotten secrets"][rand_variant-1]}!',
                        'type': 'character',
                        'position': 'left'
                    },
                    {
                        'speaker': 'Narrator',
                        'text': f'Luminescent formations pulse with magical energy throughout the cavern. {["Water drips mysteriously", "Echoes bounce off crystal walls", "Strange lights dance in the air"][rand_variant-1]}.',
                        'type': 'narrative',
                        'position': 'center'
                    }
                ],
                'scene_description': f'A crystal cavern with magical formations - Scene {scene_number + 1}',
                'choices': [
                    {'text': f'{["Touch the largest crystal formation", "Channel energy through the crystals", "Commune with crystal spirits"][rand_variant-1]}', 'consequence': 'crystal', 'health_change': -5, 'score_change': 30},
                    {'text': f'{["Follow the sound of dripping water", "Trace the energy flows", "Seek the crystal heart"][rand_variant-1]}', 'consequence': 'water', 'health_change': 5, 'score_change': 20},
                    {'text': f'{["Move carefully through the shadows", "Navigate by crystal light", "Follow ancient pathways"][rand_variant-1]}', 'consequence': 'sneak', 'health_change': 0, 'score_change': 25}
                ]
            },
            3: {
                'dialogue': [
                    {
                        'speaker': 'Fire Spirit',
                        'text': f'The flames {["test your courage", "reveal inner truth", "burn away weakness"][rand_variant-1]}, mortal!',
                        'type': 'character',
                        'position': 'left'
                    },
                    {
                        'speaker': 'Narrator',
                        'text': f'{["Infernal flames dance around you", "Fire spirits swirl in mesmerizing patterns", "Heat waves distort reality"][rand_variant-1]}. The air shimmers with intense magical heat.',
                        'type': 'narrative',
                        'position': 'center'
                    }
                ],
                'scene_description': f'A realm of living flames and fire spirits - Scene {scene_number + 1}',
                'choices': [
                    {'text': f'{["Walk through the flames boldly", "Embrace the fire within", "Challenge the flame spirits"][rand_variant-1]}', 'consequence': 'fire', 'health_change': -15, 'score_change': 35},
                    {'text': f'{["Use water magic for protection", "Create ice shields", "Call upon cooling winds"][rand_variant-1]}', 'consequence': 'water', 'health_change': 5, 'score_change': 25},
                    {'text': f'{["Find a path around the flames", "Use stealth and timing", "Wait for fire spirits to pass"][rand_variant-1]}', 'consequence': 'avoid', 'health_change': 0, 'score_change': 20}
                ]
            },
            4: {
                'dialogue': [
                    {
                        'speaker': 'Mirror Self',
                        'text': f'I am {["your fears made manifest", "what you could become", "the truth you deny"][rand_variant-1]}!',
                        'type': 'character',
                        'position': 'left'
                    },
                    {
                        'speaker': 'Narrator',
                        'text': f'{["Reflections shift and change", "Reality bends through mirrors", "Multiple versions of yourself appear"][rand_variant-1]}. The mirror realm challenges perception itself.',
                        'type': 'narrative',
                        'position': 'center'
                    }
                ],
                'scene_description': f'A hall of mirrors showing twisted reflections - Scene {scene_number + 1}',
                'choices': [
                    {'text': f'{["Accept your reflection", "Embrace your shadow", "Unite with your mirror self"][rand_variant-1]}', 'consequence': 'accept', 'health_change': 10, 'score_change': 40},
                    {'text': f'{["Shatter the lying mirrors", "Break false reflections", "Destroy the illusions"][rand_variant-1]}', 'consequence': 'destroy', 'health_change': -5, 'score_change': 30},
                    {'text': f'{["Turn away from reflections", "Seek truth beyond mirrors", "Find the real path"][rand_variant-1]}', 'consequence': 'ignore', 'health_change': 0, 'score_change': 25}
                ]
            },
            5: {
                'dialogue': [
                    {
                        'speaker': 'Ancient Sage',
                        'text': f'{["Welcome, seeker of ultimate truth", "You have reached the sacred threshold", "The final wisdom awaits you"][rand_variant-1]}.',
                        'type': 'character',
                        'position': 'left'
                    },
                    {
                        'speaker': 'Narrator',
                        'text': f'{["Divine light fills the sacred sanctum", "Cosmic energy swirls around ancient pillars", "The very air hums with transcendent power"][rand_variant-1]}. You sense this is the climax of your journey.',
                        'type': 'narrative',
                        'position': 'center'
                    },
                    {
                        'speaker': 'Inner Wisdom',
                        'text': f'{["Your choices have led you here", "All paths converge at this moment", "The ultimate test begins now"][rand_variant-1]}...',
                        'type': 'thought',
                        'position': 'right'
                    }
                ],
                'scene_description': f'The Sacred Sanctum - ultimate chamber of power - Scene {scene_number + 1}',
                'choices': [
                    {'text': f'{["Claim the cosmic power directly", "Seize transcendent energy", "Embrace ultimate power"][rand_variant-1]}', 'consequence': 'power', 'health_change': -10, 'score_change': 50},
                    {'text': f'{["Seek wisdom over power", "Ask for sacred knowledge", "Request divine guidance"][rand_variant-1]}', 'consequence': 'wisdom', 'health_change': 10, 'score_change': 45},
                    {'text': f'{["Offer yourself in service", "Pledge to help others", "Choose sacrifice over self"][rand_variant-1]}', 'consequence': 'service', 'health_change': 20, 'score_change': 60}
                ]
            }
        }
        
        scene = fallback_scenes.get(level, fallback_scenes[1]).copy()
        scene['level'] = level
        scene['difficulty'] = 'medium'
        
        # Generate image for fallback scene based on narrator text
        narrator_text = ""
        for dialogue in scene['dialogue']:
            if dialogue.get('speaker') == 'Narrator' or dialogue.get('type') == 'narrative':
                narrator_text = dialogue['text']
                break
        
        if not narrator_text:
            narrator_text = scene.get('scene_description', '')
        
        print(f"🎨 [DEBUG] About to call image_generator.generate_story_image for FALLBACK Level {level}, Scene {scene_number}")
        scene['image'] = image_generator.generate_story_image(narrator_text, level, scene_number)
        
        print(f"🔄 Using fallback scene for Level {level}, Scene {scene_number + 1} (Variant {rand_variant})")
        return scene

    def generate_completion_scene(self, level, final_score, choices_made):
        """Generate level completion scene"""
        level_info = self.level_themes.get(level, self.level_themes[1])
        
        prompt = f"""
        Create a triumphant completion scene for {level_info['title']}.
        The player has completed level {level} with final score: {final_score} and made {choices_made} choices.
        Write a satisfying conclusion (100-150 words) that celebrates their achievement.
        Return only the completion text, no JSON formatting needed.
        """
        
        try:
            response = self.model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            print(f"Error generating completion scene: {e}")
            return f"Congratulations! You have successfully completed {level_info['title']}. Your courage and wisdom have seen you through this trial. Score: {final_score} points with {choices_made} crucial decisions made."

# Initialize game agent
game_agent = GameAgent()

# Routes for serving HTML files
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/auth')
def auth():
    return render_template('auth.html')

@app.route('/levels')
def levels():
    return render_template('levels.html')

@app.route('/game')
def game():
    return render_template('game.html')

@app.route('/demo.html')
def demo():
    return render_template('demo.html')

# Serve static files - Fixed paths based on directory structure
@app.route('/styles/<path:filename>')
def styles(filename):
    return send_from_directory('../styles', filename)

@app.route('/scripts/<path:filename>')
def scripts(filename):
    return send_from_directory('../scripts', filename)

# Serve video file (specific route first)
@app.route('/introvideo.mp4')
def intro_video():
    return send_from_directory('..', 'introvideo.mp4')

# Serve monster images from root directory
@app.route('/monsters/<path:filename>')
def monsters(filename):
    return send_from_directory('..', filename)

# Alternative routes for static files (fallback)
@app.route('/static/styles/<path:filename>')
def static_styles(filename):
    return send_from_directory('../styles', filename)

@app.route('/static/scripts/<path:filename>')
def static_scripts(filename):
    return send_from_directory('../scripts', filename)

# Route for serving generated images
@app.route('/static/generated_images/<path:filename>')
def generated_images(filename):
    return send_from_directory('../static/generated_images', filename)

# Route for serving static files (loading screen, etc)
@app.route('/static/<path:filename>')
def static_files(filename):
    return send_from_directory('../static', filename)

# Route for serving background music audio files
@app.route('/textaudio.mp3')
def text_audio():
    """Serve text/dialogue background music"""
    return send_from_directory('..', 'textaudio.mp3')

@app.route('/combactaudio.mp3')
def combat_audio():
    """Serve combat background music"""
    return send_from_directory('..', 'combactaudio.mp3')

# API Routes
@app.route('/api/level-graph', methods=['GET'])
def get_level_graph():
    """Get the level graph structure"""
    try:
        completed_levels = request.args.getlist('completed', type=int)
        available_levels = game_agent.level_graph.get_available_levels(completed_levels)
        
        return jsonify({
            'success': True,
            'graph': game_agent.level_graph.graph,
            'prerequisites': game_agent.level_graph.prerequisites,
            'available_levels': available_levels
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/generate-scene', methods=['POST'])
def generate_scene():
    """Generate a new scene using AI with anti-repetition measures"""
    try:
        data = request.get_json()
        
        level = data.get('level', 1)
        difficulty = data.get('difficulty', 'medium')
        scene_number = data.get('scene_number', 0)
        previous_choice = data.get('previous_choice')
        player_name = data.get('player_name', 'Adventurer')
        reset_context = data.get('reset_context', False)
        enable_voice = data.get('enable_voice', True)  # Voice narration toggle
        
        # Reset context if requested or if starting new level
        if reset_context or scene_number == 0:
            game_agent.game_context['dialogue_history'] = []
            game_agent.game_context['story_progression'] = []
            game_agent.game_context['previous_choices'] = []
            game_agent.game_context['combat_mode'] = False  # Reset combat mode
            print(f"✨ Context reset for level {level}, scene {scene_number} - Combat mode reset")
        
        game_agent.game_context['player_name'] = player_name
        
        # Debug info for combat triggering
        combat_threshold = {1: 2, 2: 3, 3: 3, 4: 4, 5: 5}.get(level, 3)
        combat_status = game_agent.game_context.get('combat_mode', False)
        print(f"🎮 Scene request: Level {level}, Scene {scene_number + 1} (1-based), Scene Index {scene_number} (0-based), Combat threshold: {combat_threshold}, Combat active: {combat_status}")
        
        scene_data = game_agent.generate_scene(level, difficulty, scene_number, previous_choice)
        
        # Generate voice narration ONLY if explicitly requested (disabled by default for performance)
        audio_data = {}
        if enable_voice and terrifying_narrator.tts_engine:
            print("🎙️ Generating backend voice narration (not recommended - use browser speech for instant playback)...")
            dialogue_list = scene_data.get('dialogue', [])
            for i, dialogue in enumerate(dialogue_list):
                dialogue_text = dialogue.get('text', '')
                if dialogue_text:
                    audio_base64 = terrifying_narrator.generate_audio(dialogue_text)
                    if audio_base64:
                        audio_data[f'dialogue_{i}'] = audio_base64
            
            # Also narrate scene description
            scene_desc = scene_data.get('scene_description', '')
            if scene_desc:
                desc_audio = terrifying_narrator.generate_audio(scene_desc)
                if desc_audio:
                    audio_data['scene_description'] = desc_audio
        else:
            print("ℹ️ Voice generation skipped - using browser-side speech synthesis for instant narration")
        
        return jsonify({
            'success': True,
            'scene': scene_data,
            'audio': audio_data if audio_data else None,
            'has_audio': len(audio_data) > 0,
            'context_info': {
                'total_scenes': len(game_agent.game_context.get('story_progression', [])),
                'dialogue_count': len(game_agent.game_context.get('dialogue_history', [])),
                'choices_made': len(game_agent.game_context.get('previous_choices', [])),
                'combat_mode': game_agent.game_context.get('combat_mode', False),
                'combat_threshold': combat_threshold,
                'scenes_until_combat': max(0, combat_threshold - scene_number)
            }
        })
        
    except Exception as e:
        print(f"Error in generate_scene: {e}")
        return jsonify({
            'success': False,
            'error': str(e),
            'scene': game_agent._get_fallback_scene(1, 0)
        }), 500

@app.route('/api/generate_arena_image', methods=['POST'])
def generate_arena_image():
    """Generate combat arena background image based on monster type"""
    try:
        data = request.get_json()
        monster_name = data.get('monster_name', 'Unknown Monster')
        monster_type = data.get('monster_type', 'generic')
        level = data.get('level', 1)
        
        # Generate arena image using the image generator
        arena_image_url = image_generator.generate_combat_image(monster_name, level)
        
        return jsonify({
            'success': True,
            'arena_image': arena_image_url,
            'monster_name': monster_name,
            'level': level
        })
        
    except Exception as e:
        print(f"Error generating arena image: {e}")
        return jsonify({
            'success': False,
            'error': str(e),
            'arena_image': None
        }), 500

@app.route('/api/generate-voice', methods=['POST'])
def generate_voice():
    """Generate terrifying voice audio for any text"""
    try:
        data = request.get_json()
        text = data.get('text', '')
        
        if not text:
            return jsonify({
                'success': False,
                'error': 'No text provided'
            }), 400
        
        if not terrifying_narrator.tts_engine:
            return jsonify({
                'success': False,
                'error': 'Voice engine not available'
            }), 500
        
        print(f"🎙️ Generating terrifying narration for: {text[:50]}...")
        audio_base64 = terrifying_narrator.generate_audio(text)
        
        if audio_base64:
            return jsonify({
                'success': True,
                'audio': audio_base64,
                'text': text
            })
        else:
            return jsonify({
                'success': False,
                'error': 'Failed to generate audio'
            }), 500
        
    except Exception as e:
        print(f"Error in generate_voice: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/start-combat', methods=['POST'])
def start_combat():
    """Start combat mode for a specific level"""
    try:
        data = request.get_json()
        level = data.get('level', 1)
        
        # Get monster for this level
        monster = game_agent.combat_system.monsters.get(level)
        if not monster:
            return jsonify({
                'success': False,
                'error': f'No monster found for level {level}'
            }), 400
        
        # Set combat mode in game context
        game_agent.game_context['combat_mode'] = True
        game_agent.game_context['current_level'] = level
        game_agent.game_context['monster_hp'] = monster['hp']
        game_agent.game_context['hero_hp'] = 100  # Reset hero HP
        
        print(f"🔥 Combat started for Level {level}! Hero vs {monster['name']}")
        
        return jsonify({
            'success': True,
            'combat_mode': True,
            'monster': monster,
            'level': level,
            'hero_hp': 100,
            'message': f'Combat begins against {monster["name"]}!'
        })
        
    except Exception as e:
        print(f"Error starting combat: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/combat-status', methods=['GET'])
def combat_status():
    """Get current combat status and debugging info"""
    try:
        return jsonify({
            'success': True,
            'combat_mode': game_agent.game_context.get('combat_mode', False),
            'scene_count': game_agent.game_context.get('scene_count', 0),
            'previous_choices': game_agent.game_context.get('previous_choices', []),
            'story_progression': game_agent.game_context.get('story_progression', []),
            'combat_thresholds': {1: 3, 2: 4, 3: 4, 4: 5, 5: 6}
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/reset-context', methods=['POST'])
def reset_context():
    """Reset the game context to ensure fresh content generation"""
    try:
        game_agent.game_context = {
            'player_name': '',
            'current_level': 1,
            'difficulty': 'medium',
            'health': 100,
            'score': 0,
            'previous_choices': [],
            'story_progression': [],
            'character_traits': [],
            'dialogue_history': [],
            'combat_mode': False,
            'scene_count': 0,
            'used_attacks': []
        }
        
        return jsonify({
            'success': True,
            'message': 'Game context reset successfully'
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/generate-completion', methods=['POST'])
def generate_completion():
    """Generate level completion message"""
    try:
        data = request.get_json()
        
        level = data.get('level', 1)
        final_score = data.get('final_score', 0)
        choices_made = data.get('choices_made', 0)
        
        completion_text = game_agent.generate_completion_scene(level, final_score, choices_made)
        
        return jsonify({
            'success': True,
            'completion_text': completion_text
        })
        
    except Exception as e:
        print(f"Error in generate_completion: {e}")
        return jsonify({
            'success': False,
            'error': str(e),
            'completion_text': "Congratulations on completing this trial!"
        }), 500

@app.route('/api/update-context', methods=['POST'])
def update_context():
    """Update game context with player actions"""
    try:
        data = request.get_json()
        
        if 'health' in data:
            game_agent.game_context['health'] = data['health']
        if 'score' in data:
            game_agent.game_context['score'] = data['score']
        if 'choice' in data:
            game_agent.game_context['previous_choices'].append(data['choice'])
        
        return jsonify({'success': True})
        
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/test')
def test():
    return jsonify({'message': 'AI Dungeon Game API is running!', 'status': 'success'})

# Add a route to test Gemini API
@app.route('/api/test-gemini', methods=['GET'])
def test_gemini():
    """Test Gemini API connection"""
    try:
        # First, let's list available models to see what's actually available
        available_models = []
        for model in genai.list_models():
            if 'generateContent' in model.supported_generation_methods:
                available_models.append(model.name)
        
        print(f"Available models: {available_models}")
        
        if not available_models:
            return jsonify({
                'success': False,
                'error': 'No models available for generateContent'
            }), 500
        
        # Try to use the first available model - keep the full name as returned  
        model_name = available_models[0]  # Don't remove 'models/' prefix
        print(f"Trying model: {model_name}")
        
        model = genai.GenerativeModel(model_name)
        response = model.generate_content("Say hello in a magical way")
        
        return jsonify({
            'success': True,
            'message': f'Gemini API working with model: {model_name}!',
            'model_used': model_name,
            'available_models': available_models,
            'response': response.text
        })
            
    except Exception as e:
        # If dynamic detection fails, try Flash models as fallback (higher quota)
        fallback_models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest']
        
        for fallback_name in fallback_models:
            try:
                print(f"Trying lightweight fallback model: {fallback_name}")
                model = genai.GenerativeModel(fallback_name)
                response = model.generate_content("Say hello briefly")  # Short test to save quota
                return jsonify({
                    'success': True,
                    'message': f'Gemini API working with lightweight model: {fallback_name}!',
                    'model_used': fallback_name,
                    'response': response.text,
                    'note': 'Used lightweight model to conserve quota'
                })
            except Exception as fallback_error:
                error_msg = str(fallback_error)
                print(f"Fallback model {fallback_name} failed: {error_msg}")
                
                # Check if it's a quota error
                if "429" in error_msg or "quota" in error_msg.lower():
                    return jsonify({
                        'success': False,
                        'error': 'API quota exceeded. The game will use enhanced static content instead.',
                        'quota_exceeded': True,
                        'message': 'Game is still playable with varied static content!'
                    }), 429
                continue
        
        return jsonify({
            'success': False,
            'error': f'All Gemini API attempts failed. Last error: {str(e)}'
        }), 500

# Combat API Routes
@app.route('/api/combat/attack', methods=['POST'])
def combat_attack():
    """Handle hero attack in combat"""
    try:
        data = request.get_json()
        attack_type = data.get('attack_type')
        level = data.get('level', 1)
        monster_hp = data.get('monster_hp', 100)
        
        # Check if attack has been used
        if attack_type in game_agent.game_context.get('used_attacks', []):
            return jsonify({
                'success': False,
                'error': 'Attack already used!'
            }), 400
        
        # Calculate damage
        damage = game_agent.combat_system.calculate_damage(attack_type, level)
        new_monster_hp = max(0, monster_hp - damage)
        
        # Mark attack as used
        if 'used_attacks' not in game_agent.game_context:
            game_agent.game_context['used_attacks'] = []
        game_agent.game_context['used_attacks'].append(attack_type)
        
        # Get monster counter-attack if monster is still alive
        monster_attack = None
        hero_damage = 0
        if new_monster_hp > 0:
            monster_attack = game_agent.combat_system.get_monster_attack(level)
            # Apply difficulty scaling to monster damage
            difficulty = data.get('difficulty', game_agent.game_context.get('difficulty', 'medium'))
            hero_damage = game_agent.combat_system.calculate_monster_damage(monster_attack, difficulty)
            print(f"Level {level} monster counter-attack: {monster_attack['name']} for {hero_damage} damage")
            print(f"Monster attack data: {monster_attack}")
            print(f"Difficulty: {difficulty}")
        
        hero_mana = data.get('hero_mana', 100)  # Get current mana from frontend
        
        return jsonify({
            'success': True,
            'hero_damage': damage,
            'monster_hp': new_monster_hp,
            'monster_attack': monster_attack,
            'hero_damage_taken': hero_damage,
            'attack_used': attack_type,
            'hero_mana': hero_mana,
            'is_weakness': attack_type in game_agent.combat_system.monsters[level]['weaknesses']
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/demon_auto_attack', methods=['POST'])
def demon_auto_attack():
    """Handle demon auto-attack when hero is out of mana"""
    try:
        data = request.get_json()
        level = data.get('level', 1)
        difficulty = data.get('difficulty', 'medium')
        hero_health = data.get('hero_health', 100)
        monster_hp = data.get('monster_hp', 100)
        
        print(f"Demon auto-attack triggered - Level: {level}, Difficulty: {difficulty}")
        print(f"Hero health: {hero_health}, Monster HP: {monster_hp}")
        
        # Get monster attack (stronger than normal since hero can't defend)
        monster_attack = game_agent.combat_system.get_monster_attack(level)
        # Apply difficulty scaling with bonus damage (hero is vulnerable)
        base_damage = game_agent.combat_system.calculate_monster_damage(monster_attack, difficulty)
        bonus_damage = int(base_damage * 0.5)  # 50% bonus damage when hero can't attack
        total_damage = base_damage + bonus_damage
        
        print(f"Demon auto-attack: {monster_attack['name']} - Base: {base_damage}, Bonus: {bonus_damage}, Total: {total_damage}")
        
        return jsonify({
            'success': True,
            'monster_attack': monster_attack,
            'hero_damage_taken': total_damage,
            'message': f"Demon overwhelms defenseless hero with {monster_attack['name']}!"
        })
        
    except Exception as e:
        print(f"Error in demon auto-attack: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/combat/monster-data', methods=['GET'])
def get_monster_data():
    """Get monster data for a specific level"""
    try:
        level = request.args.get('level', 1, type=int)
        monster = game_agent.combat_system.monsters.get(level)
        
        if not monster:
            return jsonify({
                'success': False,
                'error': 'Monster not found'
            }), 404
        
        return jsonify({
            'success': True,
            'monster': monster
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/combat/reset', methods=['POST'])
def reset_combat():
    """Reset combat state for new battle"""
    try:
        game_agent.game_context['used_attacks'] = []
        game_agent.game_context['combat_mode'] = False
        
        # Reset all level-specific combat flags
        for level in range(1, 6):
            level_combat_key = f'combat_mode_level_{level}'
            game_agent.game_context[level_combat_key] = False
        
        return jsonify({
            'success': True,
            'message': 'Combat state reset for all levels'
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/reset-game-context', methods=['POST'])
def reset_game_context():
    """Reset entire game context for testing"""
    try:
        game_agent.game_context = {
            'dialogue_history': [],
            'story_progression': [],
            'previous_choices': [],
            'combat_mode': False,
            'used_attacks': []
        }
        
        # Reset all level-specific combat flags
        for level in range(1, 6):
            level_combat_key = f'combat_mode_level_{level}'
            game_agent.game_context[level_combat_key] = False
            
        return jsonify({
            'success': True,
            'message': 'Game context completely reset'
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/hero/attacks', methods=['GET'])
def get_hero_attacks():
    """Get available hero attacks"""
    try:
        used_attacks = game_agent.game_context.get('used_attacks', [])
        available_attacks = {}
        
        for attack_key, attack_data in game_agent.combat_system.hero_attacks.items():
            available_attacks[attack_key] = {
                **attack_data,
                'available': attack_key not in used_attacks
            }
        
        return jsonify({
            'success': True,
            'attacks': available_attacks
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/combat/recommend-attack', methods=['POST'])
def recommend_attack():
    """Get AI-powered attack recommendation using stacked autoencoder"""
    try:
        data = request.get_json()
        level = data.get('level', 1)
        monster_hp = data.get('monster_hp', 100)
        player_hp = data.get('player_hp', 100)
        used_attacks = data.get('used_attacks', [])
        available_attacks = data.get('available_attacks', 
                                   ['sword_slash', 'fire_strike', 'thunder_bolt', 'ice_shard', 'wind_blade', 'deep_forest'])
        
        # Get monster data
        monster = game_agent.combat_system.monsters.get(level, {})
        
        # Prepare combat state for the recommender
        combat_state = {
            'monster_level': level,
            'monster_hp': monster_hp,
            'monster_max_hp': monster.get('max_hp', 100),
            'player_hp': player_hp,
            'player_max_hp': 100,  # Assuming max player HP is 100
            'monster_weaknesses': monster.get('weaknesses', []),
            'monster_resistances': monster.get('resistances', []),
            'used_attacks': used_attacks,
            'available_attacks': available_attacks,
            'turn': data.get('turn', 1)
        }
        
        # Get recommendation
        if RECOMMENDER_AVAILABLE and attack_recommender:
            recommendation = get_attack_recommendation(combat_state)
        else:
            # Fallback to rule-based recommendation with used attacks tracking
            remaining_attacks = [attack for attack in available_attacks if attack not in used_attacks]
            
            if not remaining_attacks:
                remaining_attacks = available_attacks  # Reset if all used
                priority_note = " (All attacks used - cycling back)"
            else:
                priority_note = f" ({len(remaining_attacks)} fresh attacks remaining)"
            
            # Prefer weakness attacks from remaining
            weaknesses = monster.get('weaknesses', [])
            best_attack = None
            
            for weakness in weaknesses:
                if weakness in remaining_attacks:
                    best_attack = weakness
                    reasoning = f'Exploits monster weakness to {weakness}' + priority_note
                    break
            
            if not best_attack:
                # Choose highest damage from remaining attacks
                damage_map = {'deep_forest': 60, 'thunder_bolt': 42, 'fire_strike': 40, 
                             'ice_shard': 38, 'wind_blade': 36, 'sword_slash': 35}
                best_attack = max(remaining_attacks, key=lambda x: damage_map.get(x, 0))
                reasoning = f'Highest damage among unused attacks' + priority_note
            
            recommendation = {
                'primary_recommendation': best_attack,
                'confidence': 0.8,
                'reasoning': reasoning,
                'remaining_attacks': len(remaining_attacks),
                'used_attacks': used_attacks
            }
        
        return jsonify({
            'success': True,
            'recommendation': recommendation
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

# ====== REINFORCEMENT LEARNING SPELL RECOMMENDOR ======
import numpy as np

# Spell Recommendation System using Q-Learning
SPELL_ACTIONS = ["heal", "protect", "freeze"]
MAX_HEALTH = 10

def spell_step(state, action, used_spells):
    player_hp, opp_hp = state
    reward = 0
    done = False

    # If spell already used
    if used_spells[action]:
        return (player_hp, opp_hp), -1.0, False, used_spells

    if action == "heal":
        before = player_hp
        player_hp = min(MAX_HEALTH, player_hp + 2)
        reward = (player_hp - before) * 0.3
        used_spells["heal"] = True
    elif action == "protect":
        # protect = immune this turn
        used_spells["protect"] = True
    elif action == "freeze":
        # freeze = opponent skips next attack
        opp_hp -= 1
        reward = 0.5
        used_spells["freeze"] = True

    # Opponent attack (if not frozen/protected)
    if not used_spells["protect"] and not used_spells["freeze"]:
        damage = random.randint(1, 2)
        player_hp -= damage
    else:
        # only works once, then wears off
        used_spells["protect"] = False
        used_spells["freeze"] = False

    # Clamp values
    player_hp = max(0, player_hp)
    opp_hp = max(0, opp_hp)

    if opp_hp == 0:
        reward = 5.0
        done = True
    elif player_hp == 0:
        reward = -5.0
        done = True

    return (player_hp, opp_hp), reward, done, used_spells.copy()

# Q-learning setup for spells
spell_epsilon = 0.2
spell_gamma = 0.9
spell_alpha = 0.1
Spell_Q = {}

def spell_state_key(state, used_spells, action=None):
    key = (state[0], state[1],
           used_spells["heal"], used_spells["protect"], used_spells["freeze"])
    if action is not None:
        return key + (action,)
    return key

def get_spell_Q(state, used_spells, action):
    return Spell_Q.get(spell_state_key(state, used_spells, action), 0.0)

def choose_spell_action(state, used_spells):
    available_actions = [a for a in SPELL_ACTIONS if not used_spells[a]]
    if not available_actions:
        return random.choice(SPELL_ACTIONS)  # fallback
    if random.random() < spell_epsilon:
        return random.choice(available_actions)
    q_vals = [get_spell_Q(state, used_spells, a) for a in available_actions]
    return available_actions[np.argmax(q_vals)]

# Train the spell recommendation model
print("Training spell recommendation model...")
for episode in range(5000):
    state = (MAX_HEALTH, MAX_HEALTH)
    used_spells = {"heal": False, "protect": False, "freeze": False}
    done = False
    while not done:
        action = choose_spell_action(state, used_spells)
        next_state, reward, done, new_used = spell_step(state, action, used_spells)

        best_next = max([get_spell_Q(next_state, new_used, a) for a in SPELL_ACTIONS if not new_used[a]] + [0])
        old_val = get_spell_Q(state, used_spells, action)
        Spell_Q[spell_state_key(state, used_spells, action)] = old_val + spell_alpha * (reward + spell_gamma * best_next - old_val)

        state, used_spells = next_state, new_used
print("Spell recommendation model training completed!")

def recommend_spell(player_hp, opp_hp, used_spells=None):
    """Recommend spell using trained Q-learning model"""
    if used_spells is None:
        used_spells = {"heal": False, "protect": False, "freeze": False}
    
    # Normalize health values to MAX_HEALTH scale
    normalized_player_hp = min(MAX_HEALTH, max(1, int((player_hp / 100) * MAX_HEALTH)))
    normalized_opp_hp = min(MAX_HEALTH, max(1, int((opp_hp / 100) * MAX_HEALTH)))
    
    state = (normalized_player_hp, normalized_opp_hp)
    available_actions = [a for a in SPELL_ACTIONS if not used_spells[a]]
    
    if not available_actions:
        return None
        
    q_vals = {a: get_spell_Q(state, used_spells, a) for a in available_actions}
    recommended_spell = max(q_vals, key=q_vals.get)
    confidence = max(q_vals.values()) * 100  # Convert to percentage
    
    return {
        "spell": recommended_spell,
        "confidence": min(95, max(60, confidence)),  # Bound confidence between 60-95%
        "reason": get_spell_reason(recommended_spell, normalized_player_hp, normalized_opp_hp)
    }

def get_spell_reason(spell, player_hp, opp_hp):
    """Generate reason for spell recommendation"""
    if spell == "heal":
        if player_hp <= 3:
            return "Critical health - immediate healing needed"
        else:
            return "Boost health for sustained combat"
    elif spell == "protect":
        if opp_hp > player_hp:
            return "Block incoming damage from strong enemy"
        else:
            return "Defensive stance recommended"
    elif spell == "freeze":
        if opp_hp <= 3:
            return "Freeze enemy for finishing blow"
        else:
            return "Disable enemy attacks temporarily"
    return "Strategic advantage"

@app.route('/api/combat/recommend-spell', methods=['POST'])
def recommend_spell_api():
    """Get AI-powered spell recommendation using reinforcement learning"""
    try:
        data = request.get_json()
        
        # Extract parameters
        player_hp = data.get('hero_hp', 100)
        player_mana = data.get('hero_mana', 100)
        monster_hp = data.get('monster_hp', 100)
        used_spells = data.get('used_spells', {"heal": False, "protect": False, "freeze": False})
        
        # Get recommendation
        recommendation = recommend_spell(player_hp, monster_hp, used_spells)
        
        if recommendation is None:
            return jsonify({
                "success": False,
                "error": "No spells available"
            })
        
        # Add mana consideration
        spell_costs = {"heal": 20, "protect": 15, "freeze": 25}  # Example mana costs
        recommended_spell = recommendation["spell"]
        
        if player_mana < spell_costs.get(recommended_spell, 0):
            # Find alternative spell that player can afford
            available_affordable = [spell for spell in SPELL_ACTIONS 
                                  if not used_spells.get(spell, False) 
                                  and player_mana >= spell_costs.get(spell, 0)]
            
            if available_affordable:
                # Get best affordable option
                affordable_q_vals = {a: get_spell_Q((int((player_hp / 100) * MAX_HEALTH), 
                                              int((monster_hp / 100) * MAX_HEALTH)), 
                                              used_spells, a) for a in available_affordable}
                recommended_spell = max(affordable_q_vals, key=affordable_q_vals.get)
                recommendation["spell"] = recommended_spell
                recommendation["reason"] = f"Affordable option: {get_spell_reason(recommended_spell, int((player_hp / 100) * MAX_HEALTH), int((monster_hp / 100) * MAX_HEALTH))}"
        
        return jsonify({
            "success": True,
            "spell": recommendation["spell"],
            "confidence": recommendation["confidence"],
            "reason": recommendation["reason"]
        })
        
    except Exception as e:
        print(f"Error in spell recommendation: {str(e)}")
        return jsonify({
            "success": False,
            "error": str(e)
        })

# ==================== AUTHENTICATION API ROUTES ====================

@app.route('/api/auth/register', methods=['POST'])
def register_user():
    """Register a new user"""
    try:
        data = request.get_json()
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({"success": False, "error": "Username and password are required"}), 400
        
        # Hash password for security
        password_hash = hashlib.sha256(password.encode()).hexdigest()
        
        conn = get_db_connection()
        if not conn:
            return jsonify({"success": False, "error": "Database connection failed"}), 500
        
        try:
            cursor = conn.cursor()
            
            # Check if username already exists
            cursor.execute("SELECT id FROM players WHERE username = %s", (username,))
            if cursor.fetchone():
                return jsonify({"success": False, "error": "Username already exists"}), 400
            
            # Insert new user
            cursor.execute("""
                INSERT INTO players (username, email, password_hash, total_score, highest_level, games_played)
                VALUES (%s, %s, %s, 0, 0, 0)
                RETURNING id
            """, (username, email, password_hash))
            
            user_id = cursor.fetchone()['id']
            conn.commit()
            
            print(f"✅ New user registered: {username} (ID: {user_id})")
            
            return jsonify({
                "success": True,
                "message": "Registration successful",
                "user": {
                    "id": user_id,
                    "username": username,
                    "email": email
                }
            })
            
        finally:
            cursor.close()
            conn.close()
            
    except Exception as e:
        print(f"Error registering user: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/auth/login', methods=['POST'])
def login_user():
    """Login existing user"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({"success": False, "error": "Username and password are required"}), 400
        
        # Hash password
        password_hash = hashlib.sha256(password.encode()).hexdigest()
        
        conn = get_db_connection()
        if not conn:
            return jsonify({"success": False, "error": "Database connection failed"}), 500
        
        try:
            cursor = conn.cursor()
            
            # Find user and verify password
            cursor.execute("""
                SELECT id, username, email, total_score, highest_level, games_played
                FROM players
                WHERE username = %s AND password_hash = %s
            """, (username, password_hash))
            
            user = cursor.fetchone()
            
            if not user:
                return jsonify({"success": False, "error": "Invalid username or password"}), 401
            
            # Update last login time
            cursor.execute("""
                UPDATE players SET updated_at = CURRENT_TIMESTAMP WHERE id = %s
            """, (user['id'],))
            conn.commit()
            
            print(f"✅ User logged in: {username}")
            
            return jsonify({
                "success": True,
                "message": "Login successful",
                "user": {
                    "id": user['id'],
                    "username": user['username'],
                    "email": user['email'],
                    "totalScore": user['total_score'],
                    "highestLevel": user['highest_level'],
                    "gamesPlayed": user['games_played']
                }
            })
            
        finally:
            cursor.close()
            conn.close()
            
    except Exception as e:
        print(f"Error logging in user: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

# ==================== LEADERBOARD API ROUTES ====================

@app.route('/leaderboard')
def leaderboard_page():
    """Serve the leaderboard page"""
    return send_from_directory('..', 'leaderboard.html')

@app.route('/api/leaderboard', methods=['GET'])
def get_leaderboard():
    """Get leaderboard data with optional filtering"""
    try:
        # Get query parameters
        filter_type = request.args.get('filter', 'all')  # all, today, week, month
        limit = request.args.get('limit', 50, type=int)
        
        conn = get_db_connection()
        if not conn:
            return jsonify({"success": False, "error": "Database connection failed"}), 500
        
        cursor = conn.cursor()
        
        # Base query
        base_query = """
            SELECT 
                p.id,
                p.username,
                p.total_score,
                p.levels_completed,
                p.highest_level,
                p.total_time_played,
                p.games_played,
                p.created_at,
                p.updated_at
            FROM players p
        """
        
        # Add date filtering if needed
        if filter_type == 'today':
            base_query += " WHERE DATE(p.updated_at) = CURRENT_DATE"
        elif filter_type == 'week':
            base_query += " WHERE p.updated_at >= CURRENT_DATE - INTERVAL '7 days'"
        elif filter_type == 'month':
            base_query += " WHERE p.updated_at >= CURRENT_DATE - INTERVAL '30 days'"
        
        # Order by total score and limit results
        base_query += f" ORDER BY p.total_score DESC, p.levels_completed DESC LIMIT {limit}"
        
        cursor.execute(base_query)
        players = cursor.fetchall()
        
        # Convert to list of dictionaries
        leaderboard_data = []
        for i, player in enumerate(players):
            leaderboard_data.append({
                "rank": i + 1,
                "id": player['id'],
                "username": player['username'],
                "totalScore": player['total_score'],
                "levelsCompleted": player['levels_completed'],
                "highestLevel": player['highest_level'],
                "totalTimePlayed": player['total_time_played'],
                "gamesPlayed": player['games_played'],
                "joinDate": player['created_at'].isoformat() if player['created_at'] else None,
                "lastActive": player['updated_at'].isoformat() if player['updated_at'] else None
            })
        
        # Get summary statistics
        cursor.execute("SELECT COUNT(*) as total_players FROM players")
        total_players = cursor.fetchone()['total_players']
        
        cursor.execute("SELECT AVG(total_score) as avg_score FROM players WHERE total_score > 0")
        avg_score_result = cursor.fetchone()
        avg_score = float(avg_score_result['avg_score']) if avg_score_result['avg_score'] else 0
        
        cursor.execute("SELECT MAX(total_score) as highest_score FROM players")
        highest_score = cursor.fetchone()['highest_score'] or 0
        
        cursor.close()
        conn.close()
        
        return jsonify({
            "success": True,
            "leaderboard": leaderboard_data,
            "stats": {
                "totalPlayers": total_players,
                "averageScore": round(avg_score, 2),
                "highestScore": highest_score
            }
        })
        
    except Exception as e:
        print(f"Error fetching leaderboard: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/leaderboard/player/<int:player_id>', methods=['GET'])
def get_player_details(player_id):
    """Get detailed information about a specific player"""
    try:
        conn = get_db_connection()
        if not conn:
            return jsonify({"success": False, "error": "Database connection failed"}), 500
        
        cursor = conn.cursor()
        
        # Get player info
        cursor.execute("""
            SELECT * FROM players WHERE id = %s
        """, (player_id,))
        player = cursor.fetchone()
        
        if not player:
            return jsonify({"success": False, "error": "Player not found"}), 404
        
        # Get player's game sessions
        cursor.execute("""
            SELECT 
                level_number,
                score,
                time_taken,
                completed,
                session_date
            FROM game_sessions 
            WHERE player_id = %s 
            ORDER BY session_date DESC
            LIMIT 20
        """, (player_id,))
        sessions = cursor.fetchall()
        
        # Get player's rank
        cursor.execute("""
            SELECT COUNT(*) + 1 as rank 
            FROM players 
            WHERE total_score > %s
        """, (player['total_score'],))
        rank = cursor.fetchone()['rank']
        
        cursor.close()
        conn.close()
        
        # Format response
        player_data = {
            "id": player['id'],
            "username": player['username'],
            "email": player['email'],
            "totalScore": player['total_score'],
            "levelsCompleted": player['levels_completed'],
            "highestLevel": player['highest_level'],
            "totalTimePlayed": player['total_time_played'],
            "gamesPlayed": player['games_played'],
            "rank": rank,
            "joinDate": player['created_at'].isoformat() if player['created_at'] else None,
            "lastActive": player['updated_at'].isoformat() if player['updated_at'] else None,
            "recentSessions": [
                {
                    "level": session['level_number'],
                    "score": session['score'],
                    "timeTaken": session['time_taken'],
                    "completed": session['completed'],
                    "date": session['session_date'].isoformat() if session['session_date'] else None
                }
                for session in sessions
            ]
        }
        
        return jsonify({
            "success": True,
            "player": player_data
        })
        
    except Exception as e:
        print(f"Error fetching player details: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/leaderboard/update', methods=['POST'])
def update_player_score():
    """Update player score after level completion"""
    print("🏆 Leaderboard update API called!")
    try:
        data = request.get_json()
        print(f"Received data: {data}")
        
        username = data.get('username')
        level_number = data.get('level')
        score = data.get('score', 0)
        time_taken = data.get('timeTaken', 0)
        completed = data.get('completed', True)
        
        print(f"Processing: username={username}, level={level_number}, score={score}, time={time_taken}, completed={completed}")
        
        if not username or not level_number:
            print("Error: Missing username or level")
            return jsonify({"success": False, "error": "Username and level are required"}), 400
        
        print("Getting database connection...")
        conn = get_db_connection()
        if not conn:
            print("Error: Database connection failed")
            return jsonify({"success": False, "error": "Database connection failed"}), 500
        
        cursor = conn.cursor()
        
        print(f"Checking if player {username} exists...")
        # Get or create player
        cursor.execute("SELECT id, total_score, levels_completed, highest_level, games_played FROM players WHERE username = %s", (username,))
        player = cursor.fetchone()
        
        if player:
            print(f"Player found: {player}")
            player_id = player['id']
            new_total_score = player['total_score'] + score
            new_levels_completed = player['levels_completed'] + (1 if completed else 0)
            new_highest_level = max(player['highest_level'], level_number)
            new_games_played = player['games_played'] + 1
            
            print(f"Updating player: total_score={new_total_score}, levels={new_levels_completed}, highest={new_highest_level}")
            # Update player
            cursor.execute("""
                UPDATE players 
                SET total_score = %s, 
                    levels_completed = %s, 
                    highest_level = %s,
                    games_played = %s,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = %s
            """, (new_total_score, new_levels_completed, new_highest_level, new_games_played, player_id))
        else:
            print(f"Creating new player: {username}")
            # Create new player
            cursor.execute("""
                INSERT INTO players (username, total_score, levels_completed, highest_level, games_played)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id
            """, (username, score, 1 if completed else 0, level_number, 1))
            player_id = cursor.fetchone()['id']
            print(f"Created player with ID: {player_id}")
        
        print("Adding game session...")
        # Add game session
        cursor.execute("""
            INSERT INTO game_sessions (player_id, level_number, score, time_taken, completed)
            VALUES (%s, %s, %s, %s, %s)
        """, (player_id, level_number, score, time_taken, completed))
        
        conn.commit()
        cursor.close()
        conn.close()
        
        print("✅ Leaderboard update successful!")
        return jsonify({
            "success": True,
            "message": "Score updated successfully"
        })
        
    except Exception as e:
        print(f"❌ Error updating player score: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

# ==================== FEEDBACK EMAIL API ====================

@app.route('/api/send-feedback-email', methods=['POST'])
def send_feedback_email():
    """Send feedback form link to user's email via SendGrid"""
    try:
        data = request.get_json()
        user_email = data.get('email')
        username = data.get('username', 'Adventurer')
        
        if not user_email:
            return jsonify({"success": False, "error": "Email is required"}), 400
        
        # Get SendGrid API key from environment
        sendgrid_api_key = os.getenv('SEND_GRID_API_KEY')
        if not sendgrid_api_key:
            print("❌ SendGrid API key not found in .env file")
            return jsonify({"success": False, "error": "Email service not configured"}), 500
        
        # Google Form link
        form_link = "https://docs.google.com/forms/d/e/1FAIpQLSc9PNpjea-8jn4mD1JIku2qzrY1-b4WQck0elUIztQCH7lyPQ/viewform?usp=dialog"
        
        # Create motivational email content
        email_subject = "🎮 Your Feedback Matters - Chamber of Trials 🏆"
        email_body = f"""
        <html>
        <head>
            <style>
                body {{ font-family: 'Arial', sans-serif; background-color: #1a1a2e; color: #eee; padding: 20px; }}
                .container {{ max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 15px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }}
                .header {{ text-align: center; margin-bottom: 30px; }}
                .header h1 {{ color: #ffd700; font-size: 28px; margin: 0; text-shadow: 2px 2px 4px rgba(0,0,0,0.5); }}
                .content {{ background: rgba(255,255,255,0.1); padding: 25px; border-radius: 10px; backdrop-filter: blur(10px); }}
                .content p {{ line-height: 1.8; font-size: 16px; margin: 15px 0; }}
                .button {{ display: inline-block; background: linear-gradient(90deg, #f093fb 0%, #f5576c 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 25px; font-weight: bold; margin: 20px 0; transition: transform 0.3s; box-shadow: 0 5px 15px rgba(245,87,108,0.4); }}
                .button:hover {{ transform: translateY(-2px); box-shadow: 0 8px 20px rgba(245,87,108,0.6); }}
                .quote {{ font-style: italic; color: #ffd700; border-left: 4px solid #ffd700; padding-left: 15px; margin: 20px 0; }}
                .footer {{ text-align: center; margin-top: 30px; color: #aaa; font-size: 14px; }}
                .emoji {{ font-size: 24px; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1><span class="emoji">⚔️</span> Chamber of Trials <span class="emoji">🏰</span></h1>
                </div>
                <div class="content">
                    <p>Dear <strong>{username}</strong>,</p>
                    
                    <p><span class="emoji">🎉</span> Thank you for embarking on this epic adventure through the Chamber of Trials! Your courage and determination have not gone unnoticed.</p>
                    
                    <div class="quote">
                        <span class="emoji">💭</span> "The greatest glory in living lies not in never falling, but in rising every time we fall." - Your journey continues!
                    </div>
                    
                    <p><span class="emoji">📝</span> We'd love to hear about your experience! Your feedback helps us craft even more legendary adventures for brave heroes like you.</p>
                    
                    <p style="text-align: center;">
                        <a href="{form_link}" class="button">
                            <span class="emoji">✨</span> Share Your Epic Feedback <span class="emoji">🌟</span>
                        </a>
                    </p>
                    
                    <p><span class="emoji">🏆</span> Your insights are invaluable in shaping future quests and helping other adventurers on their journey!</p>
                    
                    <p><span class="emoji">⚡</span> <strong>Remember:</strong> Every great hero's feedback lights the path for those who follow.</p>
                    
                    <div class="quote">
                        <span class="emoji">🔥</span> "Success is not final, failure is not fatal: it is the courage to continue that counts." - Keep conquering!
                    </div>
                </div>
                <div class="footer">
                    <p><span class="emoji">🎮</span> May your future quests be ever victorious! <span class="emoji">⚔️</span></p>
                    <p style="color: #666;">Chamber of Trials | The Adventure Never Ends</p>
                </div>
            </div>
        </body>
        </html>
        """
        
        # Create SendGrid email
        message = Mail(
            from_email='srksanthosh29@gmail.com',  # Your verified sender email
            to_emails=user_email,
            subject=email_subject,
            html_content=email_body
        )
        
        try:
            sg = SendGridAPIClient(sendgrid_api_key)
            response = sg.send(message)
            
            print(f"✅ Feedback email sent to {user_email}")
            print(f"SendGrid Response Status: {response.status_code}")
            
            return jsonify({
                "success": True,
                "message": f"Feedback form link sent to {user_email}! Check your inbox 📧"
            })
            
        except Exception as sg_error:
            print(f"❌ SendGrid Error: {sg_error}")
            return jsonify({
                "success": False,
                "error": "Failed to send email. Please check your email address."
            }), 500
        
    except Exception as e:
        print(f"❌ Error sending feedback email: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

# Route to serve image files from the parent directory
@app.route('/<filename>')
def serve_image(filename):
    """Serve image files from the project root directory"""
    if filename.endswith(('.png', '.jpg', '.jpeg', '.gif')):
        try:
            return send_from_directory('..', filename)
        except FileNotFoundError:
            return "Image not found", 404
    return "File not found", 404

if __name__ == '__main__':
    print("Starting AI Dungeon Game Server...")
    print("Available at: http://127.0.0.1:5000")
    print("Test Gemini API at: http://127.0.0.1:5000/api/test-gemini")
    app.run(debug=True, port=5000, host='0.0.0.0')