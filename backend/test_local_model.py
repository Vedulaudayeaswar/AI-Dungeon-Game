"""
Test script for the local fine-tuned Comic-SDXL-LoRA model
This will generate a sample image to verify the setup is working correctly.
"""

import os
import time
import torch
from diffusers import DiffusionPipeline

def test_local_model():
    """Test the local fine-tuned model"""
    print("=" * 60)
    print("Testing Local Fine-Tuned Comic-SDXL-LoRA Model")
    print("=" * 60)
    print()
    
    # Check GPU availability
    print("1. Checking GPU availability...")
    if torch.cuda.is_available():
        device = "cuda"
        print(f"   ✅ GPU detected: {torch.cuda.get_device_name(0)}")
        print(f"   GPU Memory: {torch.cuda.get_device_properties(0).total_memory / 1024**3:.2f} GB")
    else:
        device = "cpu"
        print("   ⚠️  No GPU detected. Using CPU (slower)")
    print()
    
    # Load model
    print("2. Loading model...")
    print("   This may take a while on first run (downloading ~7GB)")
    start_time = time.time()
    
    try:
        pipeline = DiffusionPipeline.from_pretrained(
            "stabilityai/stable-diffusion-xl-base-1.0",
            torch_dtype=torch.float16 if device == "cuda" else torch.float32,
            use_safetensors=True
        )
        
        print("   Loading LoRA weights...")
        pipeline.load_lora_weights("CoolKrishh/Comic-SDXL-LoRA")
        
        pipeline = pipeline.to(device)
        
        if device == "cuda":
            pipeline.enable_model_cpu_offload()
            pipeline.enable_vae_slicing()
        
        load_time = time.time() - start_time
        print(f"   ✅ Model loaded successfully in {load_time:.2f} seconds")
        print()
        
    except Exception as e:
        print(f"   ❌ Error loading model: {e}")
        return False
    
    # Generate test image
    print("3. Generating test image...")
    test_prompt = "Comic Style, Comic Art, Mythic Illustration, epic fantasy dungeon with glowing crystals, mysterious ancient chamber, dramatic fantasy scene, vibrant colors, expressive shading, detailed comic book art, no text, no watermark"
    print(f"   Prompt: {test_prompt[:80]}...")
    
    gen_start = time.time()
    try:
        output = pipeline(
            prompt=test_prompt,
            num_inference_steps=30,
            guidance_scale=7.5,
            width=768,
            height=768
        ).images[0]
        
        gen_time = time.time() - gen_start
        print(f"   ✅ Image generated in {gen_time:.2f} seconds")
        print()
        
    except Exception as e:
        print(f"   ❌ Error generating image: {e}")
        import traceback
        traceback.print_exc()
        return False
    
    # Save image
    print("4. Saving test image...")
    output_dir = "../static/generated_images"
    os.makedirs(output_dir, exist_ok=True)
    
    output_path = os.path.join(output_dir, f"test_comic_style_{int(time.time())}.png")
    output.save(output_path)
    print(f"   ✅ Image saved to: {output_path}")
    print()
    
    # Summary
    print("=" * 60)
    print("✅ Test completed successfully!")
    print("=" * 60)
    print()
    print("Summary:")
    print(f"  - Device: {device.upper()}")
    print(f"  - Model load time: {load_time:.2f} seconds")
    print(f"  - Generation time: {gen_time:.2f} seconds")
    print(f"  - Output: {output_path}")
    print()
    print("Your local fine-tuned model is ready to use!")
    print()
    
    return True

if __name__ == "__main__":
    test_local_model()
