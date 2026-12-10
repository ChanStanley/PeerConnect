import asyncio
from collections import defaultdict
from fastapi import WebSocket, status

class ConnectionManager:
    def __init__(self):
        self.groups: dict[int, set[WebSocket]] = defaultdict(set)
        self.users: dict[WebSocket, int] = {} # which user owns each socket
        self._lock = asyncio.Lock()

    async def connect(self, group_id: int, ws: WebSocket, user_id: int):
        await ws.accept()
        async with self._lock:
            self.groups[group_id].add(ws)
            self.users[ws] = user_id

    async def disconnect(self, group_id: int, ws: WebSocket):
        async with self._lock:
            self.groups[group_id].discard(ws)
            if not self.groups[group_id]:
                del self.groups[group_id]
            self.users.pop(ws, None)

    async def broadcast_local(self, group_id: int, payload: dict):
        """Send to sockets connected to THIS process."""
        dead = []
        for ws in list(self.groups.get(group_id, ())):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.disconnect(group_id, ws)

    async def _close(self, targets: list[tuple[int, WebSocket]], reason: str):
        for group_id, ws in targets:
            try:
                await ws.close(code=status.WS_1008_POLICY_VIOLATION, reason=reason)
            except Exception:
                pass # already closed
            await self.disconnect(group_id, ws)

    async def disconnect_user(self, user_id: int, reason: str = "Signed out", group_id: int | None = None):
        """close every socket a user has open (account deleted, password changed),
        or only the ones in one group if group_id is given (for removing a member later)"""
        async with self._lock:
            targets = [
                (g, ws)
                for g, sockets in self.groups.items()
                for ws in sockets
                if self.users.get(ws) == user_id and (group_id is None or g == group_id)
            ]
        await self._close(targets, reason) # outside the lock: disconnect() takes it again

    async def close_group(self, group_id: int, reason: str = "This group was deleted"):
        async with self._lock:
            targets = [(group_id, ws) for ws in self.groups.get(group_id, ())]
        await self._close(targets, reason)


manager = ConnectionManager()
