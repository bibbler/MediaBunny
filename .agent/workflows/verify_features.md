1. Check if the server is running on port 5173 (Frontend) and 8000 (Backend).
   // turbo
   ```bash
   # Check ports
   if ! lsof -i :8000 > /dev/null; then
       echo "Backend not running. Starting..."
       ./start.sh &
       sleep 5
   else
       echo "Backend running on 8000."
   fi
   
   if ! lsof -i :5173 > /dev/null; then
        echo "Frontend not detected on 5173. Waiting..."
        sleep 5
   else
        echo "Frontend running on 5173."
   fi
   ```

2. Launch the Browser Agent to verify the UI.
   **CRITICAL INSTRUCTIONS FOR BROWSER AGENT:**
   - **Do NOT try multiple ports** if 5173 is reachable. One attempt is enough.
   - **Reuse tabs** if possible or close the tab after verification to keep the environment clean.
   - If the page shows a compilation error, REPORT THE ERROR CONTENT and STOP. Do not retry.
   
   ```browser
   TaskName: "Verifying MediaBunny UI"
   RecordingName: "mediabunny_verification"
   Task: "Navigate to http://localhost:5173.
   1. If the page loads an error overlay, READ THE ERROR and STOP.
   2. If the page loads, verify:
      - Title contains 'MediaBunny'.
      - 'Input Source' section exists.
      - 'Processing Options' panel exists (check for 'Vertical Format').
      - 'Session History' section exists.
   3. Close the tab when done."
   ```
