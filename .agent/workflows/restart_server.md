---
description: Restart the MediaBunny backend and frontend servers
---

1. Stop existing servers to free up ports 8000 and 5173/5174.
   // turbo
   ```bash
   pkill -f "uvicorn main:app" || true
   pkill -f "vite" || true
   # Also wait a moment for ports to clear
   sleep 1
   ```

2. Start the servers.
   ```bash
   ./start.sh
   ```
