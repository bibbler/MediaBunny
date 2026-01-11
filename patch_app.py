
import os

app_path = 'frontend/src/App.tsx'

history_ui = """                )}

                {/* Session History */}
                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-xl mt-6">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-4 flex items-center gap-2">
                        <History size={12} /> Session History
                    </h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                        {historyItems.length === 0 ? (
                            <p className="text-xs text-white/20 italic">No history yet</p>
                        ) : (
                            historyItems.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between p-2 hover:bg-white/5 rounded-lg group transition-colors">
                                    <div className="flex items-center gap-3 overflow-hidden">
                                        <div className="w-1 h-1 rounded-full bg-blue-500/50" />
                                        <span className="text-xs text-white/60 truncate max-w-[150px]" title={item.filename || 'Processed Video'}>
                                            {item.filename || 'Video'}
                                        </span>
                                    </div>
                                    <span className="text-[10px] text-white/20 font-mono">
                                        {item.timestamp ? new Date(item.timestamp * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '-'}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
"""

with open(app_path, 'r') as f:
    lines = f.readlines()

# Find the insertion point.
# We want to insert inside the Left Column, at the very end.
# Left Column ends just before "{/* Right Column: Results Gallery */}"
# So we look for that comment, then go back to the closing </div> before it.

insertion_idx = -1
for i, line in enumerate(lines):
    if "{/* Right Column: Results Gallery */}" in line:
        # The line before might be blank, the one before that should be "          </div>"
        # We want to insert BEFORE that "          </div>".
        # Let's verify.
        target_idx = i - 1
        while target_idx > 0 and "</div>" not in lines[target_idx]:
            target_idx -= 1
        
        if target_idx > 0:
            insertion_idx = target_idx # Insert BEFORE the closing div
            break

if insertion_idx != -1:
    print(f"Found insertion point at line {insertion_idx+1}")
    lines.insert(insertion_idx, history_ui)
    with open(app_path, 'w') as f:
        f.writelines(lines)
    print("Successfully patched App.tsx")
else:
    print("Could not find insertion point.")
    # Fallback debug
    for i, line in enumerate(lines):
        if i > 430 and i < 460:
            print(f"{i+1}: {line}", end='')
