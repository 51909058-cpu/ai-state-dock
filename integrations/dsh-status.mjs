import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const name = 'ai-state-dock-status';

export function apply(ctx) {
  const directory = join(process.env.LOCALAPPDATA || join(homedir(), '.config'), 'ai-state-dock');
  const file = join(directory, 'dsh-live.json');
  const temporary = join(directory, `dsh-live.${process.pid}.tmp`);
  const running = new Set();
  const approvals = new Map();
  let lastTurn = null;

  function publish() {
    try {
      const now = Date.now();
      const state = approvals.size ? 'waiting' : running.size ? 'busy'
        : lastTurn && now - lastTurn.at < 15000 ? lastTurn.state : 'idle';
      mkdirSync(directory, { recursive: true });
      writeFileSync(temporary, JSON.stringify({
        state,
        observed_at: now,
      }), { mode: 0o600 });
      renameSync(temporary, file);
    } catch {
      // A local storage error must not interrupt a Harness turn.
    }
  }

  ctx.on('agent/status', ({ agent, status }) => {
    if (status === 'running') running.add(agent.id);
    else running.delete(agent.id);
    publish();
  }, { global: true });
  ctx.on('agent/disposed', ({ agent }) => {
    running.delete(agent.id);
    clearApprovals(agent.id);
    publish();
  }, { global: true });
  ctx.on('session/event', (session, event) => {
    switch (event.type) {
      case 'approval/asked':
        approvals.set(event.data.id, session.id);
        break;
      case 'approval/decided':
        approvals.delete(event.data.id);
        break;
      case 'turn/end': {
        clearApprovals(session.id);
        const kind = event.data.reason?.kind;
        lastTurn = { state: kind === 'completed' ? 'done' : kind === 'error' ? 'error' : 'idle', at: Date.now() };
        break;
      }
      default:
        return;
    }
    publish();
  }, { global: true });

  function clearApprovals(sessionId) {
    for (const [id, session] of approvals) {
      if (session === sessionId) approvals.delete(id);
    }
  }

  ctx.effect(() => {
    publish();
    const heartbeat = setInterval(publish, 3000);
    heartbeat.unref();
    return () => {
      clearInterval(heartbeat);
      try { rmSync(temporary, { force: true }); } catch {}
    };
  });
}
