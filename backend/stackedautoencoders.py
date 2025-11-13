import numpy as np
import os
import json
import pickle
import warnings
import sys

# Protobuf compatibility fix - add this before importing tensorflow
try:
    # Create a proper module structure for google.protobuf.runtime_version
    import google.protobuf
    
    if not hasattr(google.protobuf, 'runtime_version'):
        # Create a module object for runtime_version with all required attributes
        class RuntimeVersion:
            # Add Domain enum required by TensorFlow
            class Domain:
                PUBLIC = 1
                INTERNAL = 2
                
            def ValidateProtobufRuntimeVersion(self, *args, **kwargs):
                # This is a no-op function that prevents the attribute error
                pass
                
        # Attach the module to google.protobuf
        google.protobuf.runtime_version = RuntimeVersion()
except ImportError:
    warnings.warn("Could not patch google.protobuf for TensorFlow compatibility")

# Now import TensorFlow
import tensorflow as tf
from tensorflow.keras.models import Sequential, Model
from tensorflow.keras.layers import Dense, Input
from tensorflow.keras.optimizers import Adam

class StackedAutoencoder:
    def __init__(self, input_dim=9, hidden_dims=[8, 6, 4], output_dim=6):
        """
        Stacked Autoencoder for attack recommendation
        
        Args:
            input_dim: Input features (monster stats, player stats, etc.)
            hidden_dims: Hidden layer dimensions for encoding
            output_dim: Number of attacks (6 hero attacks)
        """
        self.input_dim = input_dim
        self.hidden_dims = hidden_dims
        self.output_dim = output_dim
        self.model = None
        self.encoder = None
        self.is_trained = False
        
        # Attack mappings
        self.attack_names = ['fire', 'water', 'ice', 'deep_forest', 'thunder', 'wind']
        self.attack_effectiveness = {
            'fire': {'damage': 40, 'good_against': ['ice', 'deep_forest'], 'weak_against': ['water']},
            'water': {'damage': 35, 'good_against': ['fire'], 'weak_against': ['thunder', 'deep_forest']},
            'ice': {'damage': 38, 'good_against': ['water', 'deep_forest'], 'weak_against': ['fire', 'thunder']},
            'deep_forest': {'damage': 60, 'good_against': ['water', 'thunder'], 'weak_against': ['fire', 'ice']},
            'thunder': {'damage': 42, 'good_against': ['water', 'ice', 'wind'], 'weak_against': ['deep_forest']},
            'wind': {'damage': 36, 'good_against': ['fire'], 'weak_against': ['thunder']}
        }
        
        self.build_model()
        
    def build_model(self):
        """Build the stacked autoencoder model"""
        # Input layer
        input_layer = Input(shape=(self.input_dim,))
        
        # Encoder layers
        encoded = input_layer
        for dim in self.hidden_dims:
            encoded = Dense(dim, activation='relu')(encoded)
        
        # Decoder layers (reverse of encoder)
        decoded = encoded
        for dim in reversed(self.hidden_dims[:-1]):
            decoded = Dense(dim, activation='relu')(decoded)
        
        # Output layer (attack recommendations)
        output = Dense(self.output_dim, activation='softmax', name='attack_recommendations')(decoded)
        
        # Build the autoencoder
        self.model = Model(input_layer, output)
        self.model.compile(optimizer=Adam(learning_rate=0.001), 
                          loss='categorical_crossentropy', 
                          metrics=['accuracy'])
        
        # Build the encoder (for feature extraction)
        self.encoder = Model(input_layer, encoded)
        
    def generate_training_data(self, num_samples=1000):
        """Generate synthetic training data based on combat scenarios"""
        X = []
        y = []
        
        for _ in range(num_samples):
            # Generate combat scenario features
            monster_level = np.random.randint(1, 6)  # Monster level 1-5
            monster_hp_percent = np.random.uniform(0.1, 1.0)  # Monster HP %
            player_hp_percent = np.random.uniform(0.2, 1.0)  # Player HP %
            
            # Monster weaknesses and resistances (one-hot encoded)
            monster_weaknesses = np.random.choice([0, 1], size=6, p=[0.7, 0.3])
            monster_resistances = np.random.choice([0, 1], size=6, p=[0.8, 0.2])
            
            # Create feature vector
            features = [
                monster_level / 5.0,  # Normalized monster level
                monster_hp_percent,   # Monster HP percentage
                player_hp_percent,    # Player HP percentage
                *monster_weaknesses,  # Monster weaknesses (6 features)
            ]
            
            # Calculate optimal attack based on weaknesses and damage
            attack_scores = np.zeros(6)
            for i, attack in enumerate(self.attack_names):
                base_score = self.attack_effectiveness[attack]['damage'] / 60.0  # Normalize damage
                
                # Bonus for hitting weaknesses
                if monster_weaknesses[i]:
                    base_score *= 1.5
                    
                # Penalty for hitting resistances
                if monster_resistances[i]:
                    base_score *= 0.7
                    
                # Consider monster HP (more damage when monster is low HP)
                base_score *= (1.0 + (1.0 - monster_hp_percent) * 0.3)
                
                attack_scores[i] = base_score
            
            # Normalize to probability distribution
            attack_probs = attack_scores / np.sum(attack_scores)
            
            X.append(features)
            y.append(attack_probs)
        
        return np.array(X), np.array(y)
    
    def train(self, epochs=100, batch_size=32):
        """Train the stacked autoencoder"""
        print("Generating training data...")
        X_train, y_train = self.generate_training_data(1000)
        
        print("Training stacked autoencoder...")
        history = self.model.fit(
            X_train, y_train,
            epochs=epochs,
            batch_size=batch_size,
            validation_split=0.2,
            verbose=1
        )
        
        self.is_trained = True
        print("Training completed!")
        return history
    
    def predict_attack(self, combat_state):
        """
        Predict the best attack for the current combat state
        
        Args:
            combat_state: Dict containing combat information including used_attacks
            
        Returns:
            Dict with recommended attack and confidence
        """
        if not self.is_trained:
            print("Model not trained, using rule-based recommendation...")
            return self.rule_based_recommendation(combat_state)

        # Extract features from combat state
        features = self.extract_features(combat_state)
        features = np.array([features])
        
        # Get prediction
        prediction = self.model.predict(features, verbose=0)[0]
        
        # Get used attacks and available attacks
        used_attacks = combat_state.get('used_attacks', [])
        available_attacks = combat_state.get('available_attacks', self.attack_names)
        
        # Filter out used attacks for primary recommendation
        remaining_attacks = [attack for attack in available_attacks if attack not in used_attacks]
        
        # If no remaining attacks, use all available
        if not remaining_attacks:
            remaining_attacks = available_attacks
            priority_note = " (All attacks cycled - restarting)"
        else:
            priority_note = f" ({len(remaining_attacks)} attacks unused)"
        
        # Get recommendations from remaining attacks
        remaining_indices = [i for i, attack in enumerate(self.attack_names) 
                           if attack in remaining_attacks]
        
        if remaining_indices:
            # Boost scores for unused attacks
            boosted_prediction = prediction.copy()
            for i in remaining_indices:
                if self.attack_names[i] not in used_attacks:
                    boosted_prediction[i] += 0.05  # Small boost for fresh attacks
            
            # Get best from remaining attacks
            best_remaining_idx = remaining_indices[np.argmax(boosted_prediction[remaining_indices])]
            best_attack = self.attack_names[best_remaining_idx]
            confidence = boosted_prediction[best_remaining_idx]
        else:
            # Fallback to overall best
            best_remaining_idx = np.argmax(prediction)
            best_attack = self.attack_names[best_remaining_idx]
            confidence = prediction[best_remaining_idx]
        
        # Get top 3 overall recommendations with usage info
        top_3_idx = np.argsort(prediction)[-3:][::-1]
        recommendations = []
        
        for idx in top_3_idx:
            attack_name = self.attack_names[idx]
            is_used = attack_name in used_attacks
            reason = self.get_recommendation_reason(attack_name, combat_state)
            
            if not is_used and attack_name in remaining_attacks:
                reason += " • Fresh attack"
            elif is_used:
                reason += " • Already used"
                
            recommendations.append({
                'attack': attack_name,
                'confidence': float(prediction[idx]),
                'reason': reason,
                'used': is_used,
                'available': attack_name in remaining_attacks
            })
        
        reasoning = self.get_recommendation_reason(best_attack, combat_state)
        reasoning += priority_note
        
        return {
            'primary_recommendation': best_attack,
            'confidence': float(confidence),
            'all_recommendations': recommendations,
            'reasoning': reasoning,
            'remaining_attacks': len(remaining_attacks),
            'total_attacks': len(available_attacks),
            'used_attacks': used_attacks
        }
    
    def extract_features(self, combat_state):
        """Extract numerical features from combat state"""
        monster_level = combat_state.get('monster_level', 1)
        monster_hp_percent = combat_state.get('monster_hp', 100) / combat_state.get('monster_max_hp', 100)
        player_hp_percent = combat_state.get('player_hp', 100) / combat_state.get('player_max_hp', 100)
        
        # Monster weaknesses (convert to one-hot)
        weaknesses = combat_state.get('monster_weaknesses', [])
        monster_weaknesses = [1 if attack in weaknesses else 0 for attack in self.attack_names]
        
        features = [
            monster_level / 5.0,
            monster_hp_percent,
            player_hp_percent,
            *monster_weaknesses
        ]
        
        return features
    
    def rule_based_recommendation(self, combat_state):
        """Fallback rule-based recommendation when model isn't trained"""
        monster_weaknesses = combat_state.get('monster_weaknesses', [])
        used_attacks = combat_state.get('used_attacks', [])
        
        # Available attacks
        available_attacks = [attack for attack in self.attack_names if attack not in used_attacks]
        
        if not available_attacks:
            return {
                'primary_recommendation': 'fire',
                'confidence': 0.5,
                'reasoning': 'No attacks available - fallback recommendation'
            }
        
        # Prefer weakness attacks
        for weakness in monster_weaknesses:
            if weakness in available_attacks:
                return {
                    'primary_recommendation': weakness,
                    'confidence': 0.9,
                    'reasoning': f'Exploits monster weakness to {weakness}'
                }
        
        # Otherwise recommend highest damage available attack
        best_attack = max(available_attacks, 
                         key=lambda x: self.attack_effectiveness[x]['damage'])
        
        return {
            'primary_recommendation': best_attack,
            'confidence': 0.7,
            'reasoning': f'Highest damage attack available ({self.attack_effectiveness[best_attack]["damage"]} damage)'
        }
    
    def get_recommendation_reason(self, attack, combat_state):
        """Generate human-readable reason for recommendation"""
        monster_weaknesses = combat_state.get('monster_weaknesses', [])
        monster_hp_percent = combat_state.get('monster_hp', 100) / combat_state.get('monster_max_hp', 100)
        
        reasons = []
        
        if attack in monster_weaknesses:
            reasons.append("Exploits monster weakness")
        
        if monster_hp_percent < 0.3:
            reasons.append("High damage for finishing blow")
        
        if self.attack_effectiveness[attack]['damage'] >= 40:
            reasons.append("High base damage")
        
        if not reasons:
            reasons.append("Strategic choice based on combat analysis")
        
        return " • ".join(reasons)
    
    def save_model(self, filepath):
        """Save the trained model"""
        if self.model:
            self.model.save(filepath)
            print(f"Model saved to {filepath}")
    
    def load_model(self, filepath):
        """Load a pre-trained model"""
        if os.path.exists(filepath):
            self.model = tf.keras.models.load_model(filepath)
            self.is_trained = True
            print(f"Model loaded from {filepath}")
            return True
        return False

# Global instance for the game
try:
    attack_recommender = StackedAutoencoder()
except Exception as e:
    print(f"Error initializing StackedAutoencoder: {e}")
    attack_recommender = None

def initialize_recommender():
    """Initialize and train the attack recommender"""
    global attack_recommender
    
    # If initialization failed earlier, provide rule-based fallback
    if attack_recommender is None:
        print("Using rule-based fallback for attack recommendations")
        class FallbackRecommender:
            def predict_attack(self, combat_state):
                # Monster weaknesses
                monster_weaknesses = combat_state.get('monster_weaknesses', [])
                used_attacks = combat_state.get('used_attacks', [])
                
                # Attack types
                attack_names = ['fire', 'water', 'ice', 'deep_forest', 'thunder', 'wind']
                damage_values = {'fire': 40, 'water': 35, 'ice': 38, 'deep_forest': 60, 'thunder': 42, 'wind': 36}
                
                # Available attacks
                available_attacks = [attack for attack in attack_names if attack not in used_attacks]
                
                if not available_attacks:
                    available_attacks = attack_names
                    note = " (All attacks used - recycling)"
                else:
                    note = f" ({len(available_attacks)} fresh attacks available)"
                
                # Find best attack prioritizing weaknesses
                for weakness in monster_weaknesses:
                    if weakness in available_attacks:
                        return {
                            'primary_recommendation': weakness,
                            'confidence': 0.9,
                            'reasoning': f'Exploits monster weakness to {weakness}' + note
                        }
                
                # Otherwise use highest damage available
                best_attack = max(available_attacks, key=lambda x: damage_values.get(x, 0))
                return {
                    'primary_recommendation': best_attack,
                    'confidence': 0.75,
                    'reasoning': f'Highest damage attack available ({damage_values.get(best_attack, 0)} damage)' + note
                }
        
        return FallbackRecommender()
    
    try:
        model_path = "attack_recommender_model.h5"
        
        # Try to load existing model
        if not attack_recommender.load_model(model_path):
            print("No pre-trained model found. Training new model...")
            attack_recommender.train(epochs=50, batch_size=16)
            attack_recommender.save_model(model_path)
        
        return attack_recommender
    except Exception as e:
        print(f"Error in initialize_recommender: {e}")
        print("Falling back to rule-based recommendation system")
        # Return the fallback recommender on error
        return initialize_recommender()

def get_attack_recommendation(combat_state):
    """Get attack recommendation for the current combat state"""
    try:
        recommender = initialize_recommender()
        return recommender.predict_attack(combat_state)
    except Exception as e:
        print(f"Error in get_attack_recommendation: {e}")
        # Return a simple default recommendation on error
        monster_weaknesses = combat_state.get('monster_weaknesses', [])
        used_attacks = combat_state.get('used_attacks', [])
        
        # Simple default recommendation logic
        attack_types = ['fire', 'water', 'ice', 'deep_forest', 'thunder', 'wind']
        available = [a for a in attack_types if a not in used_attacks]
        
        if not available:
            available = attack_types
        
        # Prioritize weakness if available
        for weakness in monster_weaknesses:
            if weakness in available:
                return {
                    'primary_recommendation': weakness,
                    'confidence': 0.85,
                    'reasoning': f'Exploits monster weakness to {weakness}'
                }
                
        # Otherwise use the first available attack
        return {
            'primary_recommendation': available[0],
            'confidence': 0.6,
            'reasoning': 'Basic attack recommendation (fallback)'
        }

if __name__ == "__main__":
    # Test the recommender
    recommender = initialize_recommender()
    
    # Test combat scenario
    test_combat = {
        'monster_level': 2,
        'monster_hp': 75,
        'monster_max_hp': 150,
        'player_hp': 80,
        'player_max_hp': 100,
        'monster_weaknesses': ['fire', 'thunder'],
        'used_attacks': []
    }
    
    recommendation = get_attack_recommendation(test_combat)
    print("\nTest Recommendation:")
    print(f"Primary: {recommendation['primary_recommendation']}")
    print(f"Confidence: {recommendation['confidence']:.2f}")
    print(f"Reasoning: {recommendation['reasoning']}")
