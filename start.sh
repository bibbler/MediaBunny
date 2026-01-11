#!/bin/bash

# Kill any existing processes on ports 8000, 5173, 5174 (optional, be careful)
# lsof -ti:8000,5173,5174 | xargs kill -9 2>/dev/null

echo "🐰 Starting MediaBunny..."

# Start Backend
echo "Starting Backend..."
cd backend

# Use uv to handle dependencies and run
if ! command -v uv &> /dev/null; then
    echo "uv not found, installing..."
    curl -LsSf https://astral.sh/uv/install.sh | sh
fi

# Run uvicorn via uv in background
uv run uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "Backend running (PID: $BACKEND_PID)"

cd ..

# Start Frontend
echo "Starting Frontend..."
cd frontend
npm install # Ensure deps
npm run dev &
FRONTEND_PID=$!
echo "Frontend running (PID: $FRONTEND_PID)"

echo "Both servers are starting..."
echo "Backend: http://localhost:8000"
echo "Frontend: http://localhost:5173 (or 5174)"

# Wait for user to exit
wait $BACKEND_PID $FRONTEND_PID
