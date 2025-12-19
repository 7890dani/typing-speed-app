import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';

// --- DATA: 100 Passages (Structure) ---
const generatePassages = (mode, count) => {
  const base = {
    Easy: [
      "The quick brown fox jumps over the lazy dog, testing all the letters of the alphabet.",
      "Learning to type fast takes time and practice every single day. Focus on accuracy first.",
      "A journey of a thousand miles begins with a single step towards your final goal.",
    ],
    Medium: [
      "The digital revolution has fundamentally altered the landscape of human communication and commerce, driving rapid global integration and efficiency.",
      "Artificial intelligence is rapidly evolving, promising to reshape industries and redefine the human-computer interaction paradigm.",
      "Environmental sustainability requires a global effort, balancing economic development with ecological preservation for future generations.",
    ],
    Hard: [
      "Lexicographical analysis often involves meticulously examining the syntactical and morphological variations inherent in diachronic linguistic shifts, demanding exceptional focus and precision.",
      "The ontological presuppositions underlying contemporary scientific methodologies necessitate a thorough and critical epistemological review of foundational principles.",
      "Quantum entanglement, a phenomenon where particles become inter-connected and share the same existence, challenges classical notions of proximity and information propagation.",
    ],
  };

  const passages = base[mode] || [];
  while (passages.length < count) {
    const baseText = base[mode][passages.length % base[mode].length];
    const complexityFactor = mode === 'Hard' ? 3 : (mode === 'Medium' ? 2 : 1);
    let filler = Array(complexityFactor).fill(baseText).join(' ');
    passages.push(`${filler} (Level ${passages.length + 1} Placeholder)`);
  }
  // Ensure passages are incrementally longer for better custom matching
  return passages.slice(0, count).map((p, i) => {
    const minLength = 20; // min 20 words
    const maxLength = 200; // max 200 words
    
    // FIX: Calculate targetWordCount here before it's used
    const targetWordCount = minLength + (maxLength - minLength) * (i / (count - 1));
    
    const currentWordCount = p.split(/\s+/).filter(Boolean).length;
    
    // Simple way to force length variation: repeat the text until it meets the target length
    let finalPassage = p;
    let finalWordCount = currentWordCount;
    while (finalWordCount < targetWordCount) {
        finalPassage += " " + p;
        finalWordCount = finalPassage.split(/\s+/).filter(Boolean).length;
    }

    // Use the defined targetWordCount for slicing
    // A word is roughly 5 characters + a space, so targetWordCount * 6 is a good estimate for char count.
    return finalPassage.substring(0, finalPassage.lastIndexOf(' ', Math.floor(targetWordCount * 6)));
  });
};

const MAX_LEVELS = 100;
const PASSAGES_DATA = {
  Easy: generatePassages('Easy', MAX_LEVELS),
  Medium: generatePassages('Medium', MAX_LEVELS),
  Hard: generatePassages('Hard', MAX_LEVELS),
};
const TIME_LIMIT_SECONDS = 120; // 2 minutes
const SNAPSHOT_INTERVAL_SECONDS = 5; // Capture WPM history every 5 seconds

// Pre-calculate Word Counts for matching in 'Custom' mode
const ALL_PASSAGE_STATS = {};
Object.keys(PASSAGES_DATA).forEach(modeKey => {
    ALL_PASSAGE_STATS[modeKey] = PASSAGES_DATA[modeKey].map((passage, index) => ({
        level: index + 1,
        wordCount: passage.split(/\s+/).filter(Boolean).length,
    }));
});


// --- Helper Functions ---

const getLeaderboard = () => {
  try {
    const data = localStorage.getItem('typingLeaderboard');
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error("Could not load leaderboard from localStorage", e);
    return [];
  }
};

const saveLeaderboard = (leaderboard) => {
  try {
    localStorage.setItem('typingLeaderboard', JSON.stringify(leaderboard));
  } catch (e) {
    console.error("Could not save leaderboard to localStorage", e);
  }
};

// --- Sub-Component: WPM Chart ---
const WpmChart = ({ history, finalWpm }) => {
    if (history.length === 0) return <p className="text-center text-gray-500">No data points captured for charting.</p>;

    const maxWpm = Math.max(finalWpm, ...history.map(d => d.wpm), 60); // Ensure a minimum scale
    const maxTime = history.slice(-1)[0]?.time || TIME_LIMIT_SECONDS;
    const height = 150;
    const width = 600;
    const padding = 20;

    // Normalize data points
    const points = history.map(d => ({
        x: padding + (d.time / maxTime) * (width - 2 * padding),
        y: height - padding - (d.wpm / maxWpm) * (height - 2 * padding),
    }));
    
    // Add the final WPM point at the end time
    if (history.length > 0) {
        points.push({
            x: padding + (maxTime / maxTime) * (width - 2 * padding),
            y: height - padding - (finalWpm / maxWpm) * (height - 2 * padding),
        });
    }

    // Convert points to SVG polyline format
    const linePath = points.map(p => `${p.x},${p.y}`).join(' ');

    return (
        <div className="wpm-chart-container">
            <h3 className="chart-title">WPM Velocity Over Time</h3>
            <svg viewBox={`0 0 ${width} ${height}`} className="wpm-chart-svg">
                {/* Y-Axis Line (Max WPM) */}
                <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#333" strokeWidth="1" />
                {/* X-Axis Line (Time) */}
                <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="#333" strokeWidth="1" />

                {/* Y-Axis Labels (Simple top/bottom) */}
                <text x={padding - 5} y={padding + 5} fill="#888" textAnchor="end" fontSize="10">{Math.round(maxWpm)} WPM</text>
                <text x={padding - 5} y={height - padding + 5} fill="#888" textAnchor="end" fontSize="10">0</text>
                
                {/* X-Axis Labels (Start/End Time) */}
                <text x={padding} y={height - padding + 15} fill="#888" textAnchor="start" fontSize="10">0s</text>
                <text x={width - padding} y={height - padding + 15} fill="#888" textAnchor="end" fontSize="10">{maxTime}s</text>

                {/* The Line */}
                <polyline
                    fill="none"
                    stroke="var(--theme-primary)"
                    strokeWidth="2"
                    points={linePath}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />

                {/* Data Points */}
                {points.map((p, i) => (
                    <circle 
                        key={i} 
                        cx={p.x} 
                        cy={p.y} 
                        r={2.5} 
                        fill={i === points.length - 1 ? 'var(--color-accent-red)' : 'var(--theme-secondary)'} 
                        stroke="#111" 
                        strokeWidth="1"
                    />
                ))}
            </svg>
        </div>
    );
};

// --- Sub-Component: Submission Modal ---
const SubmissionModal = ({ scoreData, onClose, onSubmit }) => {
    const [name, setName] = useState('');

    const handleSubmit = () => {
        const finalName = name.trim() || "Anonymous";
        onSubmit(finalName);
    };

    return (
        <div className="modal-backdrop">
            <div className="modal-content shadow-glow">
                <h2 className="modal-title">Level {scoreData.level} Complete!</h2>
                <p className="modal-subtitle">You achieved 100% Accuracy. Enter your name to record your score!</p>
                
                <div className="score-summary">
                    <div className="score-item">
                        <span className="score-label">NET WPM:</span>
                        <span className="score-value-wpm">{Math.round(scoreData.wpm)}</span>
                    </div>
                    <div className="score-item">
                        <span className="score-label">Time Taken:</span>
                        <span className="score-value-time">{scoreData.timeTaken}s</span>
                    </div>
                </div>

                <div className="input-group">
                    <label htmlFor="submit-name">Racer Name:</label>
                    <input
                        id="submit-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength="15"
                        placeholder="Enter 1-15 characters"
                        className="name-input"
                    />
                </div>

                <div className="modal-actions">
                    <button className="submit-button" onClick={handleSubmit} disabled={!name.trim()}>
                        Save Score
                    </button>
                    <button className="cancel-button" onClick={onClose}>
                        Discard Score
                    </button>
                </div>
            </div>
        </div>
    );
};


// --- Main App Component ---

const THEMES = [
    { name: 'Default', class: 'theme-default' },
    { name: 'Solar Flare', class: 'theme-solar' },
    { name: 'Deep Violet', class: 'theme-violet' },
];

const App = () => {
  const [themeClass, setThemeClass] = useState(THEMES[0].class);
  const [mode, setMode] = useState('Easy');
  const [lengthMode, setLengthMode] = useState('Medium');
  const [level, setLevel] = useState(1); // Level 1-100
  const [inputText, setInputText] = useState('');
  const [wpm, setWpm] = useState(0); // Net WPM
  const [rawWpm, setRawWpm] = useState(0); // Raw WPM
  const [accuracy, setAccuracy] = useState(100);
  const [timer, setTimer] = useState(TIME_LIMIT_SECONDS);
  const [testActive, setTestActive] = useState(false);
  const [testCompleted, setTestCompleted] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [isMounted, setIsMounted] = useState(false);
  const [wpmHistory, setWpmHistory] = useState([]); 
  const [customWordCount, setCustomWordCount] = useState(50); // Custom word count input
  const [manualLevel, setManualLevel] = useState(1); // State for manual level input
  const [showModal, setShowModal] = useState(false); // Modal visibility state
  const [currentScoreData, setCurrentScoreData] = useState(null); // Data for the modal
  
  // Refs
  const synthsRef = useRef({ typing: null, error: null, success: null, fail: null });
  const intervalRef = useRef(null);
  const historyIntervalRef = useRef(null); 
  const latestInputText = useRef(inputText); 
  const startTimeRef = useRef(null);
  const passageRef = useRef(null);

  // Update latestInputText ref on every input change
  useEffect(() => {
      latestInputText.current = inputText;
  }, [inputText]);


  // Determine which passage to use based on mode and level (index is level - 1)
  const currentPassage = useMemo(() => {
    const passages = PASSAGES_DATA[mode];
    // Use level state directly to index the passage array
    return passages[(level - 1) % MAX_LEVELS];
  }, [mode, level]);

  // --- ANIMATION TRIGGER EFFECT ---
  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 100); 
    return () => clearTimeout(timer);
  }, []);

  // --- SOUND INITIALIZATION & CONTROL (Omitted for brevity, assumed functional) ---
  useEffect(() => {
      if (typeof window.Tone !== 'undefined') {
          const initializeAudio = () => {
              if (window.Tone.context.state !== 'running') {
                  window.Tone.start().then(() => {
                      console.log("Audio context resumed.");
                  });
              }
          };
          document.addEventListener('mousedown', initializeAudio, { once: true });
          document.addEventListener('touchstart', initializeAudio, { once: true });

          const typingSynth = new window.Tone.Synth({
              oscillator: { type: 'sine' },
              envelope: { attack: 0.005, decay: 0.1, sustain: 0.0, release: 0.1 },
          }).toDestination();
          typingSynth.volume.value = -18;

          const errorSynth = new window.Tone.PolySynth(window.Tone.Synth, {
              oscillator: { type: 'square' },
              envelope: { attack: 0.01, decay: 0.2, sustain: 0, release: 0.05 },
          }).toDestination();
          errorSynth.volume.value = -12;

          const successSynth = new window.Tone.MembraneSynth({
              pitchDecay: 0.05,
              octaves: 1,
              envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.4 },
          }).toDestination();
          successSynth.volume.value = -10;

          const failSynth = new window.Tone.NoiseSynth({
              noise: { type: 'brown' },
              envelope: { attack: 0.001, decay: 0.5, sustain: 0.0, release: 0.5 },
          }).toDestination();
          failSynth.volume.value = -10;

          synthsRef.current = { typing: typingSynth, error: errorSynth, success: successSynth, fail: failSynth };
      }
      
      return () => {
          Object.values(synthsRef.current).forEach(synth => {
              if (synth && typeof synth.dispose === 'function') {
                  synth.dispose();
              }
          });
      };
  }, []);

  const playTypingSound = useCallback(() => {
      if (synthsRef.current.typing) {
          const note = 'C5';
          synthsRef.current.typing.triggerAttackRelease(note, '32n');
      }
  }, []);

  const playErrorSound = useCallback(() => {
      if (synthsRef.current.error) {
          synthsRef.current.error.triggerAttackRelease(['F#3', 'G3'], '8n');
      }
  }, []);

  const playSuccessSound = useCallback(() => {
      if (synthsRef.current.success) {
          synthsRef.current.success.triggerAttackRelease('C4', '4n');
      }
  }, []);

  const playFailSound = useCallback(() => {
      if (synthsRef.current.fail) {
          synthsRef.current.fail.triggerAttackRelease('4n');
      }
  }, []);
  // --- END SOUND CONTROL ---

  // Load Leaderboard on mount
  useEffect(() => {
    setLeaderboard(getLeaderboard());
  }, []);

  // Combined Metrics Calculation (Unchanged)
  const calculateMetrics = (currentInput, passage, startTime, timeElapsedSeconds) => {
    if (timeElapsedSeconds === 0) return { netWpm: 0, rawWpm: 0, errorCount: 0 };
    
    let correctChars = 0;
    let errorCount = 0;
    const passageLength = Math.min(currentInput.length, passage.length);

    // Calculate correct chars and total errors based on typed input
    for (let i = 0; i < passageLength; i++) {
        if (currentInput[i] === passage[i]) {
            correctChars++;
        } else {
            errorCount++;
        }
    }
    // Calculate errors beyond the passage length
    if (currentInput.length > passage.length) {
        errorCount += currentInput.length - passage.length;
    }

    const totalTypedChars = currentInput.length;
    const minutesElapsed = timeElapsedSeconds / 60;
    
    // Raw WPM: Total typed characters (including errors) / 5 / minutes elapsed
    const rawWpm = (totalTypedChars / 5) / minutesElapsed;
    
    // Net WPM: (Total Typed Chars - Total Errors) / 5 / Minutes
    const netWpm = (totalTypedChars / 5 - errorCount) / minutesElapsed;
    
    return { 
        netWpm: Math.max(0, netWpm), // WPM cannot be negative
        rawWpm, 
        errorCount 
    };
  };


  const calculateAccuracy = (currentInput, passage) => {
    if (currentInput.length === 0) return 100;
    let correctChars = 0;
    const passageLength = Math.min(currentInput.length, passage.length);

    for (let i = 0; i < passageLength; i++) {
      if (currentInput[i] === passage[i]) {
        correctChars++;
      }
    }
    return (correctChars / currentInput.length) * 100;
  };

  // Logic to determine a new random level based on the current lengthMode 
  const getNewLevelForMode = useCallback((currentLengthMode, currentMode, targetWordCount) => {
    const stats = ALL_PASSAGE_STATS[currentMode];
    let passageIndex;

    if (currentLengthMode === 'Short') {
        // Levels 1-33 (Indices 0-32)
        passageIndex = Math.floor(Math.random() * 33);
    } else if (currentLengthMode === 'Medium') {
        // Levels 34-66 (Indices 33-65)
        passageIndex = 33 + Math.floor(Math.random() * 33);
    } else if (currentLengthMode === 'Long') {
        // Levels 67-100 (Indices 66-99)
        passageIndex = 66 + Math.floor(Math.random() * 34);
    } else if (currentLengthMode === 'Custom' && targetWordCount > 0) {
        // Find the passage level closest to the targetWordCount
        let closestLevel = stats[0].level;
        let minDiff = Infinity;

        stats.forEach(stat => {
            const diff = Math.abs(stat.wordCount - targetWordCount);
            if (diff < minDiff) {
                minDiff = diff;
                closestLevel = stat.level;
            }
        });
        
        // Return the closest level number
        return closestLevel;

    } else {
        // Fallback to a random level 
        passageIndex = Math.floor(Math.random() * MAX_LEVELS);
    }
    
    // Return the level number (index + 1)
    return (passageIndex % MAX_LEVELS) + 1;
  }, []);

  // Reset Test
  const resetTest = useCallback((isManualReset = false) => {
    clearInterval(intervalRef.current);
    clearInterval(historyIntervalRef.current);
    setTestActive(false);
    setTestCompleted(false);
    setTimer(TIME_LIMIT_SECONDS);
    setInputText('');
    setWpm(0);
    setRawWpm(0);
    setAccuracy(100);
    setWpmHistory([]); 
    setShowModal(false); // Close modal on reset
    setCurrentScoreData(null); // Clear score data
    
    let newLevelToSet;
    
    // Determine the level based on the reset type and current state
    if (isManualReset && lengthMode === 'Manual') {
        newLevelToSet = manualLevel; // Use the explicitly locked level
    } else if (isManualReset) {
        // If user hits "Reset Test" button but wasn't in manual lock mode,
        // we respect the current length mode settings
        newLevelToSet = getNewLevelForMode(lengthMode, mode, customWordCount);
        setManualLevel(newLevelToSet);
    } else {
        // If reset triggered by mode/length change
        newLevelToSet = getNewLevelForMode(lengthMode, mode, customWordCount);
        setManualLevel(newLevelToSet);
    }
    
    // Ensure the level is within bounds 1-100
    const finalLevel = Math.max(1, Math.min(MAX_LEVELS, newLevelToSet));

    setLevel(finalLevel);
    startTimeRef.current = null;
    setTimeout(() => passageRef.current && passageRef.current.focus(), 0);
  }, [lengthMode, mode, customWordCount, manualLevel, getNewLevelForMode]); 

  // --- Score Submission Logic ---
  const handleScoreSubmission = useCallback((racerName) => {
    if (!currentScoreData) return;

    const newEntry = {
      name: racerName, 
      wpm: Math.round(currentScoreData.wpm), 
      rawWpm: Math.round(currentScoreData.rawWpm), 
      accuracy: currentScoreData.accuracy,
      mode: currentScoreData.mode,
      lengthMode: currentScoreData.lengthMode,
      theme: currentScoreData.theme,
      level: currentScoreData.level, 
      timeTaken: currentScoreData.timeTaken,
      date: new Date().toLocaleString(),
      id: Date.now(),
    };

    const newLeaderboard = [...leaderboard, newEntry]
      .sort((a, b) => b.wpm - a.wpm)
      .slice(0, 10);

    setLeaderboard(newLeaderboard);
    saveLeaderboard(newLeaderboard);

    // Close modal and prepare for next test
    setShowModal(false);
    setCurrentScoreData(null);
    playSuccessSound();

  }, [currentScoreData, leaderboard, playSuccessSound]);


  // Handle Test End (Success or Fail)
  const handleTestEnd = useCallback((success) => {
    setTestActive(false);
    setTestCompleted(true);
    clearInterval(intervalRef.current);
    clearInterval(historyIntervalRef.current); 

    const timeElapsedSeconds = TIME_LIMIT_SECONDS - timer;
    const { netWpm, rawWpm } = calculateMetrics(inputText, currentPassage, startTimeRef.current, timeElapsedSeconds);
    const finalAccuracy = calculateAccuracy(inputText, currentPassage);

    if (success && finalAccuracy === 100) {
        // Prepare data for the submission modal
        const scoreData = {
            wpm: netWpm,
            rawWpm: rawWpm,
            accuracy: finalAccuracy,
            mode: mode,
            lengthMode: lengthMode,
            theme: THEMES.find(t => t.class === themeClass)?.name || 'Default',
            level: level,
            timeTaken: timeElapsedSeconds,
        };
        setCurrentScoreData(scoreData);
        setShowModal(true); // Show the modal for name submission
    } else {
        playFailSound();
    }
  }, [inputText, currentPassage, timer, mode, lengthMode, themeClass, level, playFailSound]);


  // --- TIMER & WPM HISTORY LOGIC ---
  useEffect(() => {
    if (testActive && timer > 0 && !testCompleted) {
      // 1. Main Timer Countdown
      intervalRef.current = setInterval(() => {
        setTimer(prevTime => {
          if (prevTime <= 1) {
            clearInterval(intervalRef.current);
            handleTestEnd(false);
            playFailSound();
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);

      // 2. WPM History Snapshotting (Every 5 seconds)
      historyIntervalRef.current = setInterval(() => {
          if (startTimeRef.current) {
              const timeElapsedSeconds = (Date.now() - startTimeRef.current) / 1000;
              if (timeElapsedSeconds > 0) {
                  // Use the ref to get the current input state
                  const { netWpm } = calculateMetrics(latestInputText.current, currentPassage, startTimeRef.current, timeElapsedSeconds);
                  setWpmHistory(prev => [...prev, { 
                      time: Math.round(timeElapsedSeconds), 
                      wpm: Math.round(netWpm) 
                  }]);
              }
          }
      }, SNAPSHOT_INTERVAL_SECONDS * 1000);

    } else if (!testActive || testCompleted) {
      clearInterval(intervalRef.current);
      clearInterval(historyIntervalRef.current);
    }

    return () => {
        clearInterval(intervalRef.current);
        clearInterval(historyIntervalRef.current);
    };
  }, [testActive, testCompleted, playFailSound, currentPassage, handleTestEnd, timer, latestInputText]);
  
  // Input Change Handler
  const handleInputChange = (e) => {
    const newText = e.target.value;
    const totalChars = currentPassage.length;
    
    if (newText.length > 0 && newText.length <= totalChars) {
        const lastCharIndex = newText.length - 1;
        if (newText[lastCharIndex] !== currentPassage[lastCharIndex]) {
            playErrorSound();
        } else {
            playTypingSound();
        }
    }

    setInputText(newText);

    if (!testActive && newText.length > 0) {
      setTestActive(true);
      setTestCompleted(false);
      startTimeRef.current = Date.now();
      setWpmHistory([]); // Reset history when starting
    }

    const timeElapsedSeconds = startTimeRef.current ? (Date.now() - startTimeRef.current) / 1000 : 0;
    const { netWpm, rawWpm } = calculateMetrics(newText, currentPassage, startTimeRef.current, timeElapsedSeconds);
    
    setWpm(netWpm); // Net WPM
    setRawWpm(rawWpm); // Raw WPM
    setAccuracy(calculateAccuracy(newText, currentPassage));

    if (newText.length === totalChars && newText.length > 0) {
      handleTestEnd(true);
    }
  };

  // Passage Rendering
  const renderPassage = () => {
    return currentPassage.split('').map((char, index) => {
      let colorClass = 'text-gray-400';
      if (index < inputText.length) {
        colorClass = inputText[index] === char ? 'correct' : 'incorrect';
      } else if (index === inputText.length && testActive) {
        colorClass = 'cursor';
      }

      return <span key={index} className={colorClass}>{char}</span>;
    });
  };

  
  // Handlers for UI buttons
  const handleModeChange = (newMode) => {
    setMode(newMode);
  };
  
  const handleLengthChange = (newLength) => {
    setLengthMode(newLength);
  };
  
  const handleThemeChange = (newThemeClass) => {
    setThemeClass(newThemeClass);
  };
  
  const handleCustomWordCountChange = (e) => {
      const value = parseInt(e.target.value);
      if (value >= 10 && value <= 200) {
          setCustomWordCount(value);
          setLengthMode('Custom'); 
      }
  };
  
  // Manual level change handler
  const handleManualLevelChange = (e) => {
      const value = parseInt(e.target.value);
      if (value >= 1 && value <= MAX_LEVELS) {
          setManualLevel(value);
      }
  };

  // Time formatting
  const formatTime = (seconds) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const getStatusMessage = () => {
      if (testCompleted) {
        if (accuracy === 100) {
            return `LEVEL ${level} COMPLETE! Final Net WPM: ${Math.round(wpm)}. Submit your score to the leaderboard.`;
        } else {
            return "TASK FAILED. Must achieve 100% accuracy to submit. Review your velocity graph below.";
        }
      }
      if (timer === 0) {
          return "TIME OUT! Review your velocity graph below and reset the level to try again.";
      }
      if (!testActive) {
        return "Type the first character to begin the test. You have 02:00 minutes.";
      }
      return "Keep typing! Focus on accuracy and speed.";
  }
  
  const passageCharCount = currentPassage.length;
  const passageWordCount = ALL_PASSAGE_STATS[mode].find(stat => stat.level === level)?.wordCount || 0;


  // Initial load and configuration change reset logic
  useEffect(() => {
    
    let newLevelToSet = level; // Default to current level
    
    // Only automatically select a new level if lengthMode is NOT 'Manual' or if the mode changed
    if (lengthMode === 'Short' || lengthMode === 'Medium' || lengthMode === 'Long' || lengthMode === 'Custom') {
        newLevelToSet = getNewLevelForMode(lengthMode, mode, customWordCount);
    }
    
    // If the determined new level is different from the current level, update both level and manualLevel state.
    if (newLevelToSet !== level) {
        setLevel(newLevelToSet);
        setManualLevel(newLevelToSet);
    }
    
    // Always reset the test interface when mode or lengthMode changes, or when custom count changes.
    resetTest(false);
    
  }, [mode, lengthMode, customWordCount]); 
  
  // --- SUB-COMPONENT: Controls Navbar ---
  const ControlsNavbar = () => (
    <nav className="controls-navbar shadow-glow">
        <div className="navbar-group">
            <span className="navbar-label">Theme:</span>
            <div className="button-group">
                {THEMES.map(t => (
                    <button
                        key={t.name}
                        className={`nav-button ${themeClass === t.class ? 'active' : ''}`}
                        onClick={() => handleThemeChange(t.class)}
                        title={t.name}
                    >
                        {t.name}
                    </button>
                ))}
            </div>
        </div>

        <div className="navbar-group">
            <span className="navbar-label">Complexity:</span>
            <div className="button-group">
                {['Easy', 'Medium', 'Hard'].map(m => (
                    <button
                        key={m}
                        className={`nav-button ${mode === m ? 'active' : ''}`}
                        onClick={() => handleModeChange(m)}
                        disabled={testActive}
                        title={`Set difficulty to ${m}`}
                    >
                        {m}
                    </button>
                ))}
            </div>
        </div>

        <div className="navbar-group">
            <span className="navbar-label">Length:</span>
            <div className="button-group">
                {['Short', 'Medium', 'Long', 'Custom'].map(l => (
                    <button
                        key={l}
                        className={`nav-button ${lengthMode === l ? 'active' : ''}`}
                        onClick={() => handleLengthChange(l)}
                        disabled={testActive}
                        title={`Set passage length to ${l}`}
                    >
                        {l}
                    </button>
                ))}
            </div>
        </div>

        <div className="navbar-group custom-level-controls">
            <span className="navbar-label">Level ({level}) / Words:</span>
            <div className="custom-input-box">
                {/* Manual Level Selector */}
                <input 
                    type="number" 
                    value={manualLevel} 
                    onChange={handleManualLevelChange} 
                    min="1" 
                    max={MAX_LEVELS} 
                    disabled={testActive}
                    title="Enter level number (1-100)"
                />
                <button 
                    className={`nav-button lock-button ${lengthMode === 'Manual' ? 'active' : ''}`}
                    onClick={() => {
                        setLengthMode('Manual');
                        resetTest(true); 
                    }}
                    disabled={testActive}
                    title="Lock the passage to this specific level"
                >
                    Lock
                </button>
            </div>
            {/* Custom Word Count Input (Shows if Custom Length is active) */}
            {lengthMode === 'Custom' && (
                <div className="custom-input-box">
                    <input 
                        type="number" 
                        value={customWordCount} 
                        onChange={handleCustomWordCountChange} 
                        min="10" 
                        max="200" 
                        disabled={testActive}
                        title="Enter desired word count (10-200)"
                    />
                    <span className="word-count-match">~{passageWordCount} W.C.</span>
                </div>
            )}
        </div>
    </nav>
  );


  return (
    <div className={`app-container ${themeClass}`}>
      {/* Tone.js CDN for sound generation */}
      <script src="https://cdnjs.cloudflare.com/ajax/libs/tone/14.8.49/Tone.min.js"></script>
      <style>{`
        /* --- GLOBAL STYLES & FONT --- */
        @import url('https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;700&family=Orbitron:wght@400;700&display=swap');

        :root {
          --color-bg-dark: #1e1e1e;
          --color-bg-light: #2a2a2a;
          --color-text-primary: #e0e0e0;
          --color-accent-red: #ff4757; 
          --color-border: #444;
          --font-mono: 'Roboto Mono', monospace;
          --font-display: 'Orbitron', sans-serif;
        }
        
        /* --- THEME DEFINITIONS --- */
        .theme-default {
            --theme-primary: #00ffaa;
            --theme-secondary: #00aaff;
            --color-bg-gradient: linear-gradient(135deg, #1e1e1e 0%, #111 100%);
        }
        .theme-solar {
            --theme-primary: #ffaa00;
            --theme-secondary: #ff4757;
            --color-bg-gradient: linear-gradient(135deg, #181100 0%, #0d0d0d 100%);
        }
        .theme-violet {
            --theme-primary: #d53a9d;
            --theme-secondary: #5d25a0;
            --color-bg-gradient: linear-gradient(135deg, #1c101e 0%, #111 100%);
        }

        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        /* --- ANIMATION KEYFRAMES --- */
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        
        @keyframes pulse-red {
            0% { box-shadow: 0 0 0 0 rgba(255, 71, 87, 0.0); }
            50% { box-shadow: 0 0 10px 5px rgba(255, 71, 87, 0.4); }
            100% { box-shadow: 0 0 0 0 rgba(255, 71, 87, 0.0); }
        }
        
        .animate-in {
            animation: fadeInUp 0.7s ease-out forwards;
            opacity: 0; 
        }

        .app-container {
          min-height: 100vh;
          background: var(--color-bg-gradient); 
          color: var(--color-text-primary);
          font-family: var(--font-mono);
          display: flex;
          flex-direction: column; /* Changed to column to stack navbar and content */
          align-items: center;
          padding: 0 20px 20px 20px;
          transition: background-color 0.5s ease;
        }
        
        /* --- UTILITIES (Theme Dependent) --- */
        .shadow-glow {
            box-shadow: 0 0 10px var(--theme-primary), 0 0 20px var(--theme-secondary);
            transition: all 0.3s ease;
        }
        
        .shadow-inset {
            box-shadow: inset 0 0 8px rgba(0, 0, 0, 0.7);
        }

        /* --- NAVBAR STYLES (NEW) --- */
        .controls-navbar {
            width: 100%;
            max-width: 1200px;
            background-color: var(--color-bg-light);
            border-bottom: 2px solid var(--theme-primary);
            border-radius: 0 0 12px 12px;
            padding: 15px 30px;
            margin-bottom: 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap; /* Allow wrapping on smaller screens */
            gap: 15px;
            min-height: 70px;
        }
        
        .navbar-group {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-shrink: 0;
        }
        
        .navbar-label {
            font-size: 0.9rem;
            font-family: var(--font-display);
            color: var(--theme-secondary); 
            white-space: nowrap;
        }
        
        .button-group {
            display: flex;
            gap: 5px;
        }
        
        .nav-button {
            padding: 6px 10px;
            border: 1px solid #555;
            border-radius: 4px;
            cursor: pointer;
            background-color: #333;
            color: var(--color-text-primary);
            font-family: var(--font-mono);
            font-size: 0.8rem;
            transition: all 0.2s ease;
        }
        
        .nav-button:hover:not(.active) {
            background-color: #444;
            transform: translateY(-1px);
        }

        .nav-button.active {
            background: var(--theme-primary);
            color: var(--color-bg-dark);
            font-weight: bold;
            box-shadow: 0 0 8px var(--theme-primary);
        }
        
        .nav-button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        
        .custom-level-controls {
            flex-grow: 1;
            justify-content: flex-end;
            min-width: 250px;
        }
        
        .custom-input-box {
            display: flex;
            align-items: center;
            gap: 5px;
        }

        .custom-input-box input {
            padding: 6px 8px;
            width: 50px;
            border-radius: 4px;
            background-color: #111;
            color: var(--theme-primary);
            border: 1px solid var(--theme-secondary);
            font-family: var(--font-mono);
            text-align: center;
            outline: none;
        }
        
        .lock-button {
            background-color: #666;
            color: white;
        }

        .lock-button.active {
            background: var(--color-accent-red);
            color: var(--color-bg-dark);
            box-shadow: 0 0 8px var(--color-accent-red);
        }
        
        .word-count-match {
            font-size: 0.8rem;
            color: #888;
        }
        
        @media (max-width: 1024px) {
            .controls-navbar {
                padding: 15px 20px;
                justify-content: flex-start;
            }
            .navbar-group {
                margin-bottom: 10px;
            }
            .custom-level-controls {
                justify-content: flex-start;
            }
        }
        
        /* --- LAYOUT AND RESPONSIVENESS --- */
        .typing-test-wrapper {
          width: 100%;
          max-width: 1200px;
          display: grid;
          gap: 30px;
          grid-template-columns: 2fr 1fr;
        }

        @media (max-width: 1024px) {
            .typing-test-wrapper {
                grid-template-columns: 1fr;
            }
        }

        /* --- GAME PANEL (Left/Top) --- */
        .game-panel {
          background-color: var(--color-bg-light);
          padding: 30px;
          border-radius: 12px;
          border: 1px solid var(--theme-secondary); 
          min-height: 500px;
        }
        
        .app-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
        }
        
        .logo-wrapper {
            display: flex;
            flex-direction: column;
        }

        .app-logo-img {
            width: 150px;
            height: 50px;
            border-radius: 4px;
            margin-bottom: 5px;
            box-shadow: 0 0 10px var(--theme-primary); 
            transition: box-shadow 0.3s ease;
        }

        .title {
            font-family: var(--font-display);
            font-size: 1.8rem;
            color: var(--theme-secondary); 
            text-shadow: 0 0 5px rgba(0, 170, 255, 0.5);
            transition: color 0.3s ease;
        }

        .status-bar {
            display: flex;
            gap: 20px; 
            font-size: 1.2rem;
            font-family: var(--font-display);
            flex-wrap: wrap;
            justify-content: flex-end; /* Align to the right in the header */
            margin-left: auto;
        }
        
        .status-item {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 8px 10px; 
            border-radius: 8px;
            background-color: rgba(0, 0, 0, 0.2);
            border: 1px solid #333;
            min-width: 90px;
        }

        .status-value {
            font-size: 1.4rem; 
            color: var(--theme-primary); 
            transition: color 0.3s ease;
        }
        
        .secondary-value {
             font-size: 0.8rem;
             color: #888;
        }

        /* --- PASSAGE INFO BAR & CENTRAL TIMER --- */
        .passage-info {
             margin-bottom: 15px; 
             font-size: 0.95rem;
             display: flex; 
             justify-content: space-between; 
             align-items: center; 
             gap: 15px; 
             min-height: 70px;
        }
        
        .passage-info-left {
            flex-shrink: 0;
            color: var(--theme-primary);
        }
        .passage-info-right {
            flex-shrink: 0;
            color: var(--theme-primary);
        }

        .timer-center-wrapper { 
            flex-grow: 1; 
            display: flex;
            justify-content: center; 
        }
        
        .timer-item {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 8px 15px;
            border-radius: 8px;
            background-color: rgba(0, 0, 0, 0.4); 
            border: 1px solid var(--theme-primary); 
            min-width: 120px;
            font-family: var(--font-display);
            font-size: 0.9rem;
            color: var(--color-text-primary);
        }

        .timer-value {
            color: var(--color-accent-red);
            font-size: 2rem; 
            padding: 5px 0px; 
            background-color: transparent; 
            border-radius: 6px;
            transition: transform 0.2s ease, color 0.5s ease;
            font-weight: bold;
        }
        
        .timer-value.warning {
            color: var(--color-accent-red);
            transform: scale(1.05);
            animation: pulse-red 1s infinite;
        }

        /* --- CURSOR --- */
        .cursor {
            border-right: 2px solid var(--theme-primary);
            animation: blink 1s infinite step-end;
            padding-right: 1px;
        }
        
        @keyframes blink {
            from, to { border-color: transparent }
            50% { border-color: var(--theme-primary); }
        }

        /* --- LEADERBOARD --- */
        .leaderboard-panel {
          background-color: var(--color-bg-light);
          padding: 30px;
          border-radius: 12px;
          border: 1px solid var(--color-border);
        }

        .leaderboard-title {
            font-family: var(--font-display);
            font-size: 1.5rem;
            margin-bottom: 20px;
            text-shadow: 0 0 3px rgba(0, 0, 0, 0.2);
            border-bottom: 2px solid #333;
            padding-bottom: 10px;
            transition: all 0.3s ease;

            background: linear-gradient(45deg, var(--theme-primary), var(--theme-secondary));
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }

        .rank-cell {
            font-weight: bold;
            color: var(--theme-primary); 
            width: 50px;
            transition: color 0.3s ease;
        }
        
        .leaderboard-table th {
            text-align: left;
            padding-bottom: 8px;
            font-size: 0.9rem;
            color: var(--theme-primary);
        }

        .leaderboard-table td {
            padding: 8px 0;
            border-bottom: 1px solid #333;
        }
        
        .leaderboard-table tr:last-child td {
            border-bottom: none;
        }


        /* --- Game-Specific Styles --- */

        .passage-box {
            background-color: rgba(0, 0, 0, 0.1);
            border: 2px solid var(--color-border);
            border-radius: 10px;
            padding: 25px;
            margin-bottom: 20px;
            line-height: 1.8;
            font-size: 1.2rem;
            min-height: 150px;
            max-height: 250px;
            overflow-y: auto;
            white-space: pre-wrap;
            transition: border-color 0.3s ease;
        }
        .correct {
            color: var(--color-text-primary);
        }

        .incorrect {
            color: var(--color-accent-red);
            background-color: rgba(255, 71, 87, 0.2);
            border-bottom: 2px solid var(--color-accent-red);
            transition: all 0.1s;
        }
        
        .typing-input {
            width: 100%;
            padding: 15px 20px;
            font-size: 1.1rem;
            font-family: var(--font-mono);
            background-color: #111;
            color: var(--color-text-primary);
            border: 2px solid var(--color-border);
            border-radius: 8px;
            outline: none;
            transition: border-color 0.3s ease, box-shadow 0.3s ease;
        }

        .typing-input:focus {
            border-color: var(--theme-secondary);
            box-shadow: 0 0 10px var(--theme-secondary);
        }
        
        .typing-input:disabled {
            background-color: #333;
            cursor: not-allowed;
            color: #888;
        }
        
        /* --- CHART & BUTTON STYLES (Unchanged) --- */
        .wpm-chart-container {
            margin-top: 10px;
            padding: 20px;
            background-color: #111;
            border-radius: 8px;
            border: 1px solid var(--color-border);
            height: 250px;
            display: flex;
            flex-direction: column;
            align-items: center;
        }
        
        .chart-title {
            font-family: var(--font-display);
            font-size: 1.1rem;
            color: var(--theme-primary);
            margin-bottom: 15px;
            border-bottom: 1px dashed #333;
            padding-bottom: 5px;
            width: 100%;
            text-align: center;
        }

        .wpm-chart-svg {
            width: 100%;
            height: 100%;
            max-height: 150px;
            overflow: visible; 
        }

        .control-buttons {
            display: flex;
            gap: 15px;
            justify-content: center;
        }

        .action-button.reset {
            padding: 10px 20px;
            border-radius: 6px;
            cursor: pointer;
            font-weight: bold;
            border: none;
            transition: all 0.2s ease;
            margin-top: 15px;
            background-color: var(--color-accent-red);
            color: var(--color-bg-dark);
        }
        
        .action-button.reset:hover {
            transform: scale(1.05);
            box-shadow: 0 0 15px var(--color-accent-red);
        }
        
        .message-bar {
            padding: 10px 15px;
            border-radius: 6px;
            margin-top: 15px;
            font-size: 1rem;
        }

        .message-bar.success {
            background-color: rgba(0, 255, 170, 0.1);
            color: var(--theme-primary);
            border: 1px solid var(--theme-primary);
        }

        .message-bar.error {
            background-color: rgba(255, 71, 87, 0.1);
            color: var(--color-accent-red);
            border: 1px solid var(--color-accent-red);
            animation: pulse-red 0.5s 3;
        }
        
        @media (max-width: 600px) {
            .app-container { padding: 10px 10px 20px 10px; }
            .game-panel, .leaderboard-panel { padding: 15px; }
            .title { font-size: 1.4rem; }
            
            .controls-navbar {
                flex-direction: column;
                align-items: flex-start;
                padding: 15px;
            }
            .navbar-group {
                width: 100%;
                justify-content: space-between;
            }
            .custom-level-controls {
                flex-direction: column;
                align-items: flex-start;
                min-width: unset;
                width: 100%;
            }
            .custom-input-box {
                margin-top: 5px;
            }
            .status-bar { 
                font-size: 1rem;
                justify-content: space-around; 
                margin-top: 10px;
                width: 100%;
                gap: 10px;
            }
            .status-item {
                padding: 5px 8px;
                min-width: 60px;
            }
            .status-value { font-size: 1.2rem; }
            .passage-box { font-size: 1rem; line-height: 1.6; padding: 15px; }
            .leaderboard-table th, .leaderboard-table td { font-size: 0.8rem; }
            .wpm-chart-container { height: 200px; padding: 10px; }
            .app-header { flex-direction: column; align-items: flex-start; }
            .status-bar { margin-left: 0; justify-content: space-around; }

            .passage-info {
                flex-direction: column; 
                align-items: center;
                gap: 10px;
            }
            .timer-center-wrapper {
                order: -1; 
                width: 100%;
            }
            .timer-item {
                min-width: 100%;
                padding: 5px 10px;
            }
            .passage-info-left, .passage-info-right {
                text-align: center;
                width: 100%;
                font-size: 0.9rem;
            }
            .timer-value {
                font-size: 1.8rem; 
            }
        }
        
        /* --- MODAL STYLES (Unchanged) --- */
        .modal-backdrop {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.8);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 1000;
        }

        .modal-content {
            background-color: var(--color-bg-light);
            padding: 40px;
            border-radius: 12px;
            width: 90%;
            max-width: 450px;
            text-align: center;
            border: 2px solid var(--theme-primary);
            animation: fadeInUp 0.5s ease-out forwards;
        }

        .modal-title {
            font-family: var(--font-display);
            font-size: 2rem;
            color: var(--theme-primary);
            margin-bottom: 10px;
            text-transform: uppercase;
        }
        
        .modal-subtitle {
            color: #bbb;
            margin-bottom: 25px;
            font-size: 1rem;
        }
        
        .score-summary {
            display: flex;
            justify-content: space-around;
            padding: 15px 0;
            margin-bottom: 25px;
            border-top: 1px dashed #444;
            border-bottom: 1px dashed #444;
        }
        
        .score-item {
            display: flex;
            flex-direction: column;
            align-items: center;
        }
        
        .score-label {
            font-size: 0.9rem;
            color: var(--theme-secondary);
            margin-bottom: 5px;
        }
        
        .score-value-wpm {
            font-family: var(--font-display);
            font-size: 2.2rem;
            color: var(--theme-primary);
        }

        .score-value-time {
            font-family: var(--font-mono);
            font-size: 1.5rem;
            color: var(--color-text-primary);
        }


        .input-group {
            margin-bottom: 30px;
            text-align: left;
        }

        .input-group label {
            display: block;
            margin-bottom: 8px;
            color: var(--theme-secondary);
            font-weight: bold;
        }

        .name-input {
            width: 100%;
            padding: 12px 15px;
            border-radius: 6px;
            border: 2px solid #555;
            background-color: #111;
            color: var(--color-text-primary);
            font-size: 1.1rem;
            font-family: var(--font-mono);
            outline: none;
            transition: border-color 0.3s ease;
        }

        .name-input:focus {
            border-color: var(--theme-primary);
        }

        .modal-actions {
            display: flex;
            justify-content: space-between;
            gap: 15px;
        }

        .submit-button, .cancel-button {
            padding: 10px 20px;
            border-radius: 6px;
            font-weight: bold;
            cursor: pointer;
            border: none;
            transition: all 0.2s ease;
            flex-grow: 1;
        }

        .submit-button {
            background: linear-gradient(90deg, var(--theme-primary), var(--theme-secondary));
            color: var(--color-bg-dark);
        }
        
        .submit-button:disabled {
            background: #444;
            color: #888;
            cursor: not-allowed;
            box-shadow: none;
        }

        .submit-button:hover:not(:disabled) {
            transform: translateY(-2px);
            box-shadow: 0 5px 15px rgba(0, 255, 170, 0.4);
        }
        
        .cancel-button {
            background-color: #333;
            color: var(--color-text-primary);
        }
        
        .cancel-button:hover {
            background-color: #555;
        }
      `}</style>
      
      {/* 1. CONTROLS NAVBAR */}
      <ControlsNavbar />

      <div className="typing-test-wrapper">
        <div className={`game-panel shadow-glow ${isMounted ? 'animate-in' : ''}`} style={{ animationDelay: '0.1s' }}>
          
          <div className="app-header">
              <div className="logo-wrapper">
                  <img 
                      src="https://placehold.co/150x50/1e1e1e/00ffaa?text=Typing+Speed+Master_New+Era" 
                      alt="Typing Speed Master New Era" 
                      className="app-logo-img"
                  />
                  <h1 className="title">Typing Speed Test</h1>
              </div>
              
              {/* STATUS BAR (Now only WPM and Accuracy) */}
              <div className="status-bar">
                <div className="status-item">
                  WPM
                  <span className="status-value">{Math.round(wpm)}</span>
                  <span className="secondary-value">NET</span>
                </div>
                <div className="status-item">
                  Accuracy
                  <span className="status-value">{Math.round(accuracy)}%</span>
                  <span className="secondary-value">PERC</span>
                </div>
              </div>
          </div>
          
          {/* PASSAGE INFO AREA (Now includes the centered timer) */}
          <div className="passage-info">
            <span className="passage-info-left">
                Current Level: {level} (Mode: {mode})
            </span>
            
            <div className="timer-center-wrapper"> 
                <div className="timer-item">
                    Time Left
                    <span className={`timer-value ${timer <= 10 && testActive ? 'warning' : ''}`}>
                        {formatTime(timer)}
                    </span>
                </div>
            </div>
            
            <span className="passage-info-right">
                Words: ~{passageWordCount} | Chars: {passageCharCount}
            </span>
          </div>


          <div className="passage-box shadow-inset">
            <p className="passage-box-text">
              {renderPassage()}
            </p>
          </div>

          <div className="input-area">
            {testCompleted || timer === 0 ? (
                <WpmChart history={wpmHistory} finalWpm={wpm} />
            ) : (
                <input
                    ref={passageRef}
                    className="typing-input"
                    type="text"
                    value={inputText}
                    onChange={handleInputChange}
                    onPaste={(e) => e.preventDefault()}
                    disabled={timer === 0 || testCompleted || showModal}
                    placeholder={testActive ? "Start typing..." : "Click here and start typing to begin the test."}
                    autoFocus
                />
            )}
          </div>

          <div className={
              `message-bar ${testCompleted ? (accuracy === 100 ? 'success' : 'error') : (timer === 0 ? 'error' : 'success')}`
          }>
            {getStatusMessage()}
          </div>

          <div className="control-buttons">
            <button className="action-button reset" onClick={() => resetTest(true)}>
              Reset Test (New Level)
            </button>
          </div>
        </div>

        <div className={`leaderboard-panel shadow-glow ${isMounted ? 'animate-in' : ''}`} style={{ animationDelay: '0.3s' }}>
          <h2 className="leaderboard-title">Top 10 Leaderboard ({mode} | {lengthMode})</h2>
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th className="rank-cell">#</th>
                <th style={{ width: '15%' }}>Name</th>
                <th style={{ width: '15%' }}>Level</th>
                <th style={{ width: '25%' }}>NET WPM</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard
                .filter(entry => entry.mode === mode && entry.lengthMode === lengthMode)
                .map((entry, index) => (
                <tr key={entry.id}>
                  <td className="rank-cell">{index + 1}.</td>
                  <td>{entry.name || 'N/A'}</td> 
                  <td>{entry.level}</td>
                  <td className="wpm-cell">{Math.round(entry.wpm)}</td>
                  <td>{entry.timeTaken}s</td>
                </tr>
              ))}
              {leaderboard.filter(entry => entry.mode === mode && entry.lengthMode === lengthMode).length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', color: '#888', paddingTop: '20px' }}>
                    No scores yet for {mode} / {lengthMode}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <p style={{marginTop: '20px', fontSize: '0.85rem', color: '#888'}}>
             Scores are locally stored.
          </p>
        </div>
      </div>
      
      {/* --- RENDER MODAL --- */}
      {showModal && currentScoreData && (
        <SubmissionModal 
            scoreData={currentScoreData} 
            onClose={() => {
                setShowModal(false); 
                setCurrentScoreData(null);
            }} 
            onSubmit={handleScoreSubmission} 
        />
      )}
    </div>
  );
};

export default App;