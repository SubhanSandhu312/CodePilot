// Real-time editing. While anyone has a shared project open, a Yjs document per project
// is the source of truth for file contents and is written back to MongoDB.
import { Server } from 'socket.io';
import * as Y from 'yjs';
import { Project } from '../models/Project.js';
import { userFromToken, COOKIE } from '../middleware/auth.js';
import { canEdit } from './access.js';
import { MAX_FILE_CHARS } from './files.js';

const rooms = new Map();
let io;

function setText(doc, name, content) {
  const texts = doc.getMap('files');
  let text = texts.get(name);
  if (!text) {
    text = new Y.Text();
    texts.set(name, text);
  }
  if (text.toString() !== content) {
    text.delete(0, text.length);
    text.insert(0, content);
  }
}

function openRoom(projectId) {
  if (!rooms.has(projectId)) {
    rooms.set(projectId, (async () => {
      const project = await Project.findById(projectId);
      const doc = new Y.Doc();
      project.files.forEach((f) => setText(doc, f.name, f.content));
      const room = { doc, timer: null, members: 0, dirty: false };
      doc.on('update', (update, origin) => {
        const target = origin?.id ? origin.to(projectId) : io.to(projectId);
        target.emit('doc:update', update);
        // Changes made by the server are already in the database.
        if (!origin?.id) return;
        room.dirty = true;
        clearTimeout(room.timer);
        room.timer = setTimeout(() => persist(projectId).catch(console.error), 800);
      });
      return room;
    })());
  }
  return rooms.get(projectId);
}

export async function persist(projectId) {
  const pending = rooms.get(String(projectId));
  if (!pending) return;
  const room = await pending;
  if (!room.dirty) return;
  clearTimeout(room.timer);
  room.dirty = false;
  const texts = room.doc.getMap('files');
  const project = await Project.findById(projectId).select('files');
  if (!project) return;
  const $set = { updatedAt: new Date() };
  // Matching on the names keeps a concurrent rename or delete from being overwritten.
  const filter = { _id: projectId };
  project.files.forEach((file, i) => {
    filter[`files.${i}.name`] = file.name;
    const text = texts.get(file.name);
    if (text) $set[`files.${i}.content`] = text.toString().slice(0, MAX_FILE_CHARS);
  });
  await Project.updateOne(filter, { $set });
}

export const flushAll = () => Promise.all([...rooms.keys()].map(persist));

/** Call after files were changed through the REST API. */
export async function syncRoom(project) {
  const pending = rooms.get(String(project._id));
  if (!pending) return;
  const room = await pending;
  const names = new Set(project.files.map((f) => f.name));
  room.doc.transact(() => {
    const texts = room.doc.getMap('files');
    [...texts.keys()].filter((name) => !names.has(name)).forEach((name) => texts.delete(name));
    project.files.forEach((f) => setText(room.doc, f.name, f.content));
  });
  io.to(String(project._id)).emit('files:changed');
}

export function attachCollab(server) {
  io = new Server(server, { maxHttpBufferSize: 2e6 });

  io.use(async (socket, next) => {
    const match = (socket.handshake.headers.cookie || '').match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`));
    socket.data.user = await userFromToken(match && decodeURIComponent(match[1]));
    next(socket.data.user ? undefined : new Error('unauthorized'));
  });

  io.on('connection', (socket) => {
    let projectId = null;
    let room = null;

    const leave = async () => {
      if (!room) return;
      const [id, current] = [projectId, room];
      room = null;
      socket.leave(id);
      socket.to(id).emit('peer:left');
      current.members -= 1;
      if (current.members === 0) {
        await persist(id);
        if (current.members === 0) rooms.delete(id);
      }
    };

    socket.on('join', async (id, reply) => {
      if (typeof reply !== 'function') return;
      try {
        const project = await Project.findById(id).select('owner collaborators');
        if (!project || !canEdit(project, socket.data.user)) return reply({ error: 'No access' });
        await leave();
        projectId = String(project._id);
        room = await openRoom(projectId);
        room.members += 1;
        socket.join(projectId);
        reply({ state: Y.encodeStateAsUpdate(room.doc) });
        socket.to(projectId).emit('peer:joined');
      } catch (err) {
        console.error(err);
        reply({ error: 'Could not open the live session' });
      }
    });

    socket.on('doc:update', (update) => {
      if (!room) return;
      try {
        Y.applyUpdate(room.doc, new Uint8Array(update), socket);
      } catch (err) {
        console.error('Bad collaboration update', err.message);
      }
    });

    socket.on('awareness', (update) => room && socket.to(projectId).emit('awareness', update));
    socket.on('leave', () => leave().catch(console.error));
    socket.on('disconnect', () => leave().catch(console.error));
  });
  return io;
}

export function dropRoom(projectId) {
  rooms.delete(String(projectId));
  io?.to(String(projectId)).emit('project:closed');
  io?.in(String(projectId)).socketsLeave(String(projectId));
}
