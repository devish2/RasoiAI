#!/bin/bash
# deploy.sh - Helper script to publish RasoiAI to Google Cloud Run

echo "============================================="
echo "   RasoiAI Google Cloud Run Deployment       "
echo "============================================="

# Check if gcloud CLI is installed
if ! command -v gcloud &> /dev/null
then
    echo "❌ Error: gcloud command line tool is not installed."
    echo "Please install the Google Cloud SDK first: https://cloud.google.com/sdk"
    exit 1
fi

# Verify active project
PROJECT_ID=$(gcloud config get-value project 2>/dev/null)
if [ -z "$PROJECT_ID" ]; then
    echo "⚠️ Warning: No active Google Cloud project detected."
    echo "Please run: gcloud config set project <YOUR_PROJECT_ID>"
    exit 1
else
    echo "✅ Active Google Cloud Project: $PROJECT_ID"
fi

# Prompt for Gemini API Key (optional but recommended)
echo "---------------------------------------------"
echo "Enter your GEMINI_API_KEY (optional, press Enter to skip and configure in console later):"
read -r GEMINI_KEY

# Set up environment configuration parameters
ENV_VARS=""
if [ -n "$GEMINI_KEY" ]; then
  ENV_VARS="--set-env-vars GEMINI_API_KEY=$GEMINI_KEY"
fi

# Run deployment
echo "🚀 Initiating deployment to Google Cloud Run..."
gcloud run deploy rasoi-ai \
  --source . \
  --port 8000 \
  --allow-unauthenticated \
  $ENV_VARS

if [ $? -eq 0 ]; then
  echo "---------------------------------------------"
  echo "🎉 Success! RasoiAI is now live."
else
  echo "---------------------------------------------"
  echo "❌ Deployment failed. Please check the logs above."
fi
