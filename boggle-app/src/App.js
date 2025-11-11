import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import { GAME_STATE } from './game_state_enum';

// Update this URL to match your Django server
// For Codio: Replace with your Codio box URL (e.g., 'https://your-box-name-8000.codio.io/api')
// For local: Use 'http://localhost:8000/api'
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';

function App() {
  const [gameState, setGameState] = useState(GAME_STATE.NOT_STARTED);
  const [size, setSize] = useState(4);
  const [grid, setGrid] = useState([]);
  const [game, setGame] = useState({});
  const [foundSolutions, setFoundSolutions] = useState([]);
  const [allSolutions, setAllSolutions] = useState([]);
  const [currentWord, setCurrentWord] = useState('');
  const [selectedCells, setSelectedCells] = useState([]);
  const [savedGames, setSavedGames] = useState([]);
  const [saveGameName, setSaveGameName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(180); // 3 minutes
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'register'
  const [authData, setAuthData] = useState({ username: '', password: '', email: '' });
  const [leaderboard, setLeaderboard] = useState([]);

  // Configure axios to include credentials
  axios.defaults.withCredentials = true;

  // Check authentication status on mount
  useEffect(() => {
    checkAuth();
    loadLeaderboard();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/user/`);
      if (response.data && response.data.id) {
        setIsAuthenticated(true);
        setUser(response.data);
      }
    } catch (error) {
      setIsAuthenticated(false);
      setUser(null);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE_URL}/auth/register/`, authData);
      await handleLogin(e);
    } catch (error) {
      alert(error.response?.data?.error || 'Registration failed');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/login/`, {
        username: authData.username,
        password: authData.password
      });
      if (response.data) {
        setIsAuthenticated(true);
        setUser(response.data);
        setShowAuthDialog(false);
        setAuthData({ username: '', password: '', email: '' });
        loadSavedGames();
      }
    } catch (error) {
      alert(error.response?.data?.error || 'Login failed');
    }
  };

  const handleLogout = async () => {
    setIsAuthenticated(false);
    setUser(null);
  };

  const loadSavedGames = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/games/?user_only=true`);
      setSavedGames(response.data);
    } catch (error) {
      console.error('Error loading saved games:', error);
    }
  };

  const loadLeaderboard = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/leaderboard/?limit=10`);
      setLeaderboard(response.data);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    }
  };

  // Convert string to array
  const Convert = (s) => {
    if (!s) return [];
    s = s.replace(/'/g, '');
    s = s.replace('[', '');
    s = s.replace(']', '');
    const tokens = s.split(",")
      .map(token => token.trim())
      .filter(token => token !== '');
    return tokens;
  };

  // Create game when gameState changes to IN_PROGRESS
  useEffect(() => {
    if (gameState === GAME_STATE.IN_PROGRESS) {
      const url = `${API_BASE_URL}/game/create/${size}`;
      axios.get(url)
        .then((response) => {
          const data = response.data;
          setGame(data);
          try {
            const gridData = typeof data.grid === 'string' ? JSON.parse(data.grid) : data.grid;
            setGrid(gridData);
          } catch (e) {
            const s = data.grid.replace(/'/g, '"');
            setGrid(JSON.parse(s));
          }
          setFoundSolutions([]);
          setCurrentWord('');
          setSelectedCells([]);
          setScore(0);
          setTimeLeft(180);
        })
        .catch((err) => {
          console.error('Error creating game:', err);
          alert('Failed to create game. Please try again.');
        });
    }
  }, [gameState, size]);

  // Update allSolutions when game.foundwords changes
  useEffect(() => {
    if (game && game.foundwords) {
      try {
        const words = typeof game.foundwords === 'string' ? JSON.parse(game.foundwords) : game.foundwords;
        setAllSolutions(Array.isArray(words) ? words : Convert(game.foundwords));
      } catch (e) {
        setAllSolutions(Convert(game.foundwords));
      }
    }
  }, [game]);

  // Timer countdown
  useEffect(() => {
    let timer;
    if (gameState === GAME_STATE.IN_PROGRESS && timeLeft > 0) {
      timer = setTimeout(() => {
        setTimeLeft(timeLeft - 1);
      }, 1000);
    } else if (timeLeft === 0 && gameState === GAME_STATE.IN_PROGRESS) {
      endGame();
    }
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState, timeLeft]);

  const startGame = () => {
    setGameState(GAME_STATE.IN_PROGRESS);
  };

  const endGame = async () => {
    setGameState(GAME_STATE.FINISHED);
    if (isAuthenticated && game.id) {
      try {
        await axios.post(`${API_BASE_URL}/leaderboard/submit/`, {
          game_id: game.id,
          score: score,
          words_found: foundSolutions.length
        });
        loadLeaderboard();
      } catch (error) {
        console.error('Error submitting score:', error);
      }
    }
  };

  const resetGame = () => {
    setGameState(GAME_STATE.NOT_STARTED);
    setGrid([]);
    setFoundSolutions([]);
    setCurrentWord('');
    setSelectedCells([]);
    setScore(0);
    setTimeLeft(180);
  };

  const handleCellClick = (row, col) => {
    if (gameState !== GAME_STATE.IN_PROGRESS) return;

    const cellIndex = row * size + col;
    const isSelected = selectedCells.includes(cellIndex);

    if (isSelected) {
      // Deselect if clicking the last selected cell
      if (selectedCells[selectedCells.length - 1] === cellIndex) {
        const newSelected = selectedCells.slice(0, -1);
        setSelectedCells(newSelected);
        updateCurrentWord(newSelected);
      }
    } else {
      // Check if cell is adjacent to last selected cell
      if (selectedCells.length === 0 || isAdjacent(selectedCells[selectedCells.length - 1], cellIndex)) {
        const newSelected = [...selectedCells, cellIndex];
        setSelectedCells(newSelected);
        updateCurrentWord(newSelected);
      }
    }
  };

  const isAdjacent = (index1, index2) => {
    const row1 = Math.floor(index1 / size);
    const col1 = index1 % size;
    const row2 = Math.floor(index2 / size);
    const col2 = index2 % size;
    return Math.abs(row1 - row2) <= 1 && Math.abs(col1 - col2) <= 1;
  };

  const updateCurrentWord = (selected) => {
    const word = selected.map(index => {
      const row = Math.floor(index / size);
      const col = index % size;
      return grid[row][col];
    }).join('').toUpperCase();
    setCurrentWord(word);
  };

  const submitWord = () => {
    if (currentWord.length < 3) {
      alert('Word must be at least 3 letters long!');
      return;
    }

    if (foundSolutions.includes(currentWord)) {
      alert('Word already found!');
      setCurrentWord('');
      setSelectedCells([]);
      return;
    }

    if (allSolutions.includes(currentWord)) {
      setFoundSolutions([...foundSolutions, currentWord]);
      // Calculate score: 3-4 letters = 1 point, 5 = 2, 6 = 3, 7 = 5, 8+ = 11
      let points = 0;
      if (currentWord.length <= 4) points = 1;
      else if (currentWord.length === 5) points = 2;
      else if (currentWord.length === 6) points = 3;
      else if (currentWord.length === 7) points = 5;
      else points = 11;
      setScore(score + points);
      setCurrentWord('');
      setSelectedCells([]);
    } else {
      alert('Word not found in dictionary!');
      setCurrentWord('');
      setSelectedCells([]);
    }
  };

  const saveGame = async () => {
    if (!isAuthenticated) {
      setShowAuthDialog(true);
      return;
    }

    if (!saveGameName.trim()) {
      alert('Please enter a name for your game');
      return;
    }

    try {
      await axios.post(`${API_BASE_URL}/game/save/`, {
        name: saveGameName,
        grid: grid,
        size: size,
        foundwords: foundSolutions
      });
      alert('Game saved successfully!');
      setShowSaveDialog(false);
      setSaveGameName('');
      loadSavedGames();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to save game');
    }
  };

  const loadGame = async (gameId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/game/${gameId}/`);
      const data = response.data;
      setGame(data);
      try {
        const gridData = typeof data.grid === 'string' ? JSON.parse(data.grid) : data.grid;
        setGrid(gridData);
      } catch (e) {
        const s = data.grid.replace(/'/g, '"');
        setGrid(JSON.parse(s));
      }
      setSize(data.size);
      try {
        const words = typeof data.foundwords === 'string' ? JSON.parse(data.foundwords) : data.foundwords;
        setFoundSolutions(Array.isArray(words) ? words : []);
      } catch (e) {
        setFoundSolutions([]);
      }
      setGameState(GAME_STATE.IN_PROGRESS);
      setTimeLeft(180);
      setShowLoadDialog(false);
    } catch (error) {
      alert('Failed to load game');
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="App">
      <header className="app-header">
        <h1>🎲 Boggle Game</h1>
        {isAuthenticated ? (
          <div className="user-info">
            <span>Welcome, {user?.username}!</span>
            <button onClick={handleLogout} className="btn-secondary">Logout</button>
          </div>
        ) : (
          <button onClick={() => setShowAuthDialog(true)} className="btn-secondary">Login/Register</button>
        )}
      </header>

      {showAuthDialog && (
        <div className="modal-overlay" onClick={() => setShowAuthDialog(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>{authMode === 'login' ? 'Login' : 'Register'}</h2>
            <form onSubmit={authMode === 'login' ? handleLogin : handleRegister}>
              <input
                type="text"
                placeholder="Username"
                value={authData.username}
                onChange={(e) => setAuthData({ ...authData, username: e.target.value })}
                required
              />
              {authMode === 'register' && (
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={authData.email}
                  onChange={(e) => setAuthData({ ...authData, email: e.target.value })}
                />
              )}
              <input
                type="password"
                placeholder="Password"
                value={authData.password}
                onChange={(e) => setAuthData({ ...authData, password: e.target.value })}
                required
              />
              <div className="modal-buttons">
                <button type="submit" className="btn-primary">
                  {authMode === 'login' ? 'Login' : 'Register'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setAuthMode(authMode === 'login' ? 'register' : 'login');
                    setAuthData({ username: '', password: '', email: '' });
                  }}
                >
                  {authMode === 'login' ? 'Need to register?' : 'Already have an account?'}
                </button>
              </div>
            </form>
            <button className="close-btn" onClick={() => setShowAuthDialog(false)}>×</button>
          </div>
        </div>
      )}

      <div className="game-container">
        <div className="game-controls">
          {gameState === GAME_STATE.NOT_STARTED && (
            <div className="start-section">
              <div className="size-selector">
                <label>Grid Size:</label>
                <select value={size} onChange={(e) => setSize(parseInt(e.target.value))}>
                  <option value={3}>3x3</option>
                  <option value={4}>4x4</option>
                  <option value={5}>5x5</option>
                </select>
              </div>
              <button onClick={startGame} className="btn-primary btn-large">Start New Game</button>
              {isAuthenticated && (
                <button onClick={() => { setShowLoadDialog(true); loadSavedGames(); }} className="btn-primary btn-large">
                  Load Saved Game
                </button>
              )}
            </div>
          )}

          {gameState === GAME_STATE.IN_PROGRESS && (
            <div className="game-info">
              <div className="info-item">
                <span className="label">Time:</span>
                <span className={`value ${timeLeft < 30 ? 'warning' : ''}`}>{formatTime(timeLeft)}</span>
              </div>
              <div className="info-item">
                <span className="label">Score:</span>
                <span className="value">{score}</span>
              </div>
              <div className="info-item">
                <span className="label">Words Found:</span>
                <span className="value">{foundSolutions.length} / {allSolutions.length}</span>
              </div>
              <div className="game-actions">
                {isAuthenticated && (
                  <button onClick={() => setShowSaveDialog(true)} className="btn-secondary">Save Game</button>
                )}
                <button onClick={endGame} className="btn-secondary">End Game</button>
              </div>
            </div>
          )}

          {gameState === GAME_STATE.FINISHED && (
            <div className="finished-section">
              <h2>Game Over!</h2>
              <div className="final-stats">
                <p>Final Score: <strong>{score}</strong></p>
                <p>Words Found: <strong>{foundSolutions.length} / {allSolutions.length}</strong></p>
              </div>
              <div className="game-actions">
                <button onClick={resetGame} className="btn-primary">New Game</button>
                {isAuthenticated && (
                  <button onClick={() => { setShowLoadDialog(true); loadSavedGames(); }} className="btn-secondary">
                    Load Saved Game
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {grid.length > 0 && (
          <div className="game-board-container">
            <div className="game-board" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
              {grid.map((row, rowIndex) =>
                row.map((cell, colIndex) => {
                  const cellIndex = rowIndex * size + colIndex;
                  const isSelected = selectedCells.includes(cellIndex);
                  const isLastSelected = selectedCells[selectedCells.length - 1] === cellIndex;
                  return (
                    <div
                      key={`${rowIndex}-${colIndex}`}
                      className={`cell ${isSelected ? 'selected' : ''} ${isLastSelected ? 'last-selected' : ''}`}
                      onClick={() => handleCellClick(rowIndex, colIndex)}
                    >
                      {cell}
                    </div>
                  );
                })
              )}
            </div>

            <div className="word-input-section">
              <div className="current-word">
                <span className="label">Current Word:</span>
                <span className="word-display">{currentWord || 'Select letters...'}</span>
              </div>
              <button
                onClick={submitWord}
                disabled={currentWord.length < 3}
                className="btn-primary"
              >
                Submit Word
              </button>
            </div>
          </div>
        )}

        <div className="solutions-section">
          <div className="found-words">
            <h3>Found Words ({foundSolutions.length})</h3>
            <div className="words-list">
              {foundSolutions.map((word, index) => (
                <span key={index} className="word-tag found">{word}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showSaveDialog && (
        <div className="modal-overlay" onClick={() => setShowSaveDialog(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Save Game</h2>
            <input
              type="text"
              placeholder="Enter game name"
              value={saveGameName}
              onChange={(e) => setSaveGameName(e.target.value)}
              className="input-field"
            />
            <div className="modal-buttons">
              <button onClick={saveGame} className="btn-primary">Save</button>
              <button onClick={() => { setShowSaveDialog(false); setSaveGameName(''); }} className="btn-secondary">
                Cancel
              </button>
            </div>
            <button className="close-btn" onClick={() => setShowSaveDialog(false)}>×</button>
          </div>
        </div>
      )}

      {showLoadDialog && (
        <div className="modal-overlay" onClick={() => setShowLoadDialog(false)}>
          <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
            <h2>Load Saved Game</h2>
            <div className="saved-games-list">
              {savedGames.length === 0 ? (
                <p>No saved games found</p>
              ) : (
                savedGames.map((savedGame) => (
                  <div key={savedGame.id} className="saved-game-item">
                    <div className="saved-game-info">
                      <h4>{savedGame.name}</h4>
                      <p>Size: {savedGame.size}x{savedGame.size} | Created: {new Date(savedGame.created_at).toLocaleDateString()}</p>
                    </div>
                    <button onClick={() => loadGame(savedGame.id)} className="btn-primary">Load</button>
                  </div>
                ))
              )}
            </div>
            <button className="close-btn" onClick={() => setShowLoadDialog(false)}>×</button>
          </div>
        </div>
      )}

      <div className="leaderboard-section">
        <h3>🏆 Leaderboard</h3>
        <div className="leaderboard-list">
          {leaderboard.length === 0 ? (
            <p>No scores yet</p>
          ) : (
            leaderboard.map((entry, index) => (
              <div key={entry.id} className="leaderboard-item">
                <span className="rank">#{index + 1}</span>
                <span className="username">{entry.user}</span>
                <span className="score">{entry.score} pts</span>
                <span className="words">{entry.words_found} words</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
