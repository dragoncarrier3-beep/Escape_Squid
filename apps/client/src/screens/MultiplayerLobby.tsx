import { useState, useEffect, useCallback } from 'react';
import { RACE_MODES } from '@escapesquid/shared';
import { useGameStore } from '../stores/gameStore';
import { socketManager } from '../multiplayer/SocketManager';

type LobbyPlayer = { id: string; name: string; ready: boolean };

const card: React.CSSProperties = {
  width: 'min(380px, 92vw)', padding: 18, borderRadius: 14,
  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
};

export function MultiplayerLobby() {
  const reset = useGameStore((s) => s.reset);
  const setRoomCode = useGameStore((s) => s.setRoomCode);
  const updateOpponent = useGameStore((s) => s.updateOpponent);
  const playerName = useGameStore((s) => s.playerName);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const character = useGameStore((s) => s.character);
  const countdown = useGameStore((s) => s.mpCountdown);

  const [mode, setMode] = useState<'choose' | 'join' | 'waiting'>('choose');
  const [joinCode, setJoinCode] = useState('');
  const [roomCode, setLocalRoomCode] = useState('');
  const [duration, setDuration] = useState(RACE_MODES[0].duration);
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(socketManager.isConnected);

  useEffect(() => {
    const socket = socketManager.connect();
    setConnected(socket.connected);
    const unsubConnection = socketManager.onConnection(setConnected);

    const onRoom = (room: { code: string; players: LobbyPlayer[]; duration?: number }) => {
      setLocalRoomCode(room.code);
      setRoomCode(room.code);
      setPlayers(room.players);
      if (room.duration) setDuration(room.duration);
      const other = room.players.find((p) => p.id !== socket.id);
      if (other) updateOpponent({ name: other.name, connected: true });
      setError('');
      setMode('waiting');
    };
    const onJoined = (p: LobbyPlayer & { character?: string }) => {
      setPlayers((prev) => [...prev.filter((x) => x.id !== p.id), { id: p.id, name: p.name, ready: false }]);
      updateOpponent({ name: p.name, connected: true, character: p.character === 'male' ? 'male' : 'female' });
    };
    const onReady = (id: string) => setPlayers((prev) => prev.map((p) => (p.id === id ? { ...p, ready: true } : p)));
    const onLeft = (id: string) => setPlayers((prev) => prev.filter((p) => p.id !== id).map((p) => ({ ...p, ready: false })));
    const onRematch = (list: LobbyPlayer[]) => setPlayers(list);
    const onError = (msg: string) => setError(msg);

    socket.on('room:created', onRoom);
    socket.on('room:joined', onRoom);
    socket.on('room:player-joined', onJoined);
    socket.on('room:player-ready', onReady);
    socket.on('room:player-left', onLeft);
    socket.on('room:rematch', onRematch);
    socket.on('error', onError);

    return () => {
      unsubConnection();
      socket.off('room:created', onRoom);
      socket.off('room:joined', onRoom);
      socket.off('room:player-joined', onJoined);
      socket.off('room:player-ready', onReady);
      socket.off('room:player-left', onLeft);
      socket.off('room:rematch', onRematch);
      socket.off('error', onError);
    };
  }, [setRoomCode, updateOpponent]);

  const name = playerName.trim() || 'Player';
  const handleCreate = useCallback(() => socketManager.createRoom(name, character, duration), [name, character, duration]);
  const handleJoin = useCallback(() => {
    if (joinCode.trim().length < 4) return;
    socketManager.joinRoom(joinCode.trim().toUpperCase(), name, character);
  }, [joinCode, name, character]);

  const handleBack = useCallback(() => {
    socketManager.leaveRoom();
    socketManager.disconnect();
    reset();
  }, [reset]);

  const me = players.find((p) => p.id === socketManager.id);
  const modeName = RACE_MODES.find((m) => m.duration === duration)?.name ?? '';

  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflowY: 'auto',
      alignItems: 'center', padding: '28px 16px', gap: 14,
      background: 'linear-gradient(180deg, #071A35, #0a2a5a)',
    }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 900, color: 'var(--turquoise)', letterSpacing: '0.08em' }}>
        MULTIPLAYER
      </h1>
      <div style={{ fontSize: 12, color: connected ? 'rgba(255,255,255,0.5)' : 'var(--coral)' }}>
        {connected ? 'Connected to race server · private 2-player rooms' : 'Connecting to race server...'}
      </div>

      {countdown > 0 && (
        <div style={{ fontSize: 80, fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--turquoise)', textShadow: '0 0 30px rgba(0,229,212,0.5)' }}>
          {countdown}
        </div>
      )}

      {mode !== 'waiting' && (
        <div style={card}>
          <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.1em' }}>DISPLAY NAME</label>
          <input
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value.slice(0, 16))}
            placeholder="Player"
            aria-label="Display name"
            style={{
              width: '100%', marginTop: 6, padding: '10px 12px', borderRadius: 8,
              border: '2px solid rgba(0,229,212,0.3)', background: 'rgba(7,26,53,0.8)', color: '#fff', fontSize: 15,
            }}
          />
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.1em', marginTop: 14 }}>ACTIVITY</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <div style={{ flex: 1, padding: 10, borderRadius: 8, background: 'var(--turquoise)', color: 'var(--navy)', fontWeight: 800, fontSize: 13, textAlign: 'center' }}>
              RUN SINGAPORE
            </div>
            <div style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px dashed rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.35)', fontSize: 11, textAlign: 'center' }}>
              Ride (multiplayer not yet available)
            </div>
          </div>
        </div>
      )}

      {mode === 'choose' && (
        <div style={card}>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.1em' }}>RACE LENGTH (HOST)</div>
          <div style={{ display: 'flex', gap: 6, margin: '6px 0 14px' }}>
            {RACE_MODES.map((m) => (
              <button key={m.id} onClick={() => setDuration(m.duration)} style={{
                flex: 1, padding: '8px 4px', borderRadius: 8, fontSize: 11, fontWeight: 700,
                background: duration === m.duration ? 'var(--gold)' : 'rgba(255,255,255,0.08)',
                color: duration === m.duration ? 'var(--navy)' : 'rgba(255,255,255,0.6)',
              }}>
                {m.duration / 60} min
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={handleCreate} disabled={!connected} style={{
              flex: 1, padding: '13px', borderRadius: 10, fontSize: 15, fontWeight: 900, fontFamily: 'var(--font-display)',
              background: 'linear-gradient(135deg, var(--turquoise), #00c4b6)', color: 'var(--navy)', opacity: connected ? 1 : 0.5,
            }}>
              CREATE ROOM
            </button>
            <button onClick={() => setMode('join')} style={{
              flex: 1, padding: '13px', borderRadius: 10, fontSize: 15, fontWeight: 800, fontFamily: 'var(--font-display)',
              background: 'rgba(23,105,255,0.2)', color: '#6ea2ff', border: '1px solid rgba(23,105,255,0.45)',
            }}>
              JOIN ROOM
            </button>
          </div>
        </div>
      )}

      {mode === 'join' && (
        <div style={{ ...card, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <input
            placeholder="ROOM CODE"
            aria-label="Room code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            style={{
              width: 220, padding: '12px', borderRadius: 8, border: '2px solid rgba(0,229,212,0.3)',
              background: 'rgba(7,26,53,0.8)', color: '#fff', fontSize: 22, textAlign: 'center',
              fontFamily: 'var(--font-display)', letterSpacing: '0.3em',
            }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={handleJoin} disabled={!connected} style={{
              padding: '10px 28px', borderRadius: 10, fontSize: 14, fontWeight: 800, fontFamily: 'var(--font-display)',
              background: 'var(--turquoise)', color: 'var(--navy)',
            }}>
              JOIN
            </button>
            <button onClick={() => setMode('choose')} style={{ padding: '10px 16px', borderRadius: 10, fontSize: 13, background: 'rgba(255,255,255,0.08)', color: '#fff' }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {mode === 'waiting' && (
        <div style={{ ...card, textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>Room code — share with your opponent</div>
          <div data-testid="room-code" style={{ fontSize: 38, fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--gold)', letterSpacing: '0.3em', margin: '4px 0 6px' }}>
            {roomCode}
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginBottom: 14 }}>
            Run Singapore · {modeName} ({duration / 60} min)
          </div>
          {players.map((p) => (
            <div key={p.id} style={{
              padding: '9px 14px', borderRadius: 8, marginBottom: 6, background: 'rgba(255,255,255,0.05)',
              display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 600,
            }}>
              <span>{p.name}{p.id === socketManager.id ? ' (you)' : ''}</span>
              <span style={{ color: p.ready ? 'var(--turquoise)' : 'rgba(255,255,255,0.35)', fontSize: 12 }}>{p.ready ? 'READY' : 'NOT READY'}</span>
            </div>
          ))}
          {players.length < 2 && (
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', margin: '8px 0' }}>Waiting for a second player to join…</div>
          )}
          <button onClick={() => socketManager.ready()} disabled={me?.ready || countdown > 0} style={{
            marginTop: 8, padding: '11px 32px', borderRadius: 10, fontSize: 15, fontWeight: 900, fontFamily: 'var(--font-display)',
            background: me?.ready ? 'rgba(255,255,255,0.1)' : 'var(--turquoise)', color: me?.ready ? 'rgba(255,255,255,0.6)' : 'var(--navy)',
          }}>
            {me?.ready ? 'WAITING FOR OPPONENT' : 'READY'}
          </button>
        </div>
      )}

      {error && <div style={{ color: 'var(--coral)', fontSize: 13 }}>{error}</div>}

      <button onClick={handleBack} style={{
        padding: '8px 18px', borderRadius: 8, fontSize: 12, fontWeight: 600,
        background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.6)',
      }}>
        LEAVE & BACK TO MENU
      </button>
    </div>
  );
}
