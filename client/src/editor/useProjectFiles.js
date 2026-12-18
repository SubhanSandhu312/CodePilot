import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import * as Y from 'yjs';
import { applyAwarenessUpdate, Awareness, encodeAwarenessUpdate } from 'y-protocols/awareness';
import { api } from '../lib/api.js';

const COLORS = ['#c2410c', '#15803d', '#7e22ce', '#0e7490', '#be123c', '#a16207'];

const readDoc = (doc, order) => {
  const texts = doc.getMap('files');
  const names = [...order.filter((n) => texts.has(n)), ...[...texts.keys()].filter((n) => !order.includes(n)).sort()];
  return names.map((name) => ({ name, content: texts.get(name).toString() }));
};

/**
 * Holds the files of an open project and keeps them saved.
 * Private projects autosave over REST. Shared projects edit a live Yjs document.
 */
export function useProjectFiles(projectId, initialFiles, live, { user, onProjectClosed }) {
  const [files, setFiles] = useState(initialFiles);
  const [status, setStatus] = useState(live ? 'connecting' : 'saved');
  const [session, setSession] = useState(null);
  const filesRef = useRef(initialFiles);
  const dirty = useRef(new Set());
  const timer = useRef(null);
  const saving = useRef(Promise.resolve());
  const closed = useRef(onProjectClosed);
  closed.current = onProjectClosed;

  const show = useCallback((next) => {
    filesRef.current = next;
    setFiles(next);
  }, []);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    // Saves are chained so an older request can never land after a newer one.
    saving.current = saving.current.then(async () => {
      if (!dirty.current.size) return;
      const names = [...dirty.current];
      dirty.current.clear();
      setStatus('saving');
      try {
        const changed = filesRef.current.filter((f) => names.includes(f.name));
        await api(`/projects/${projectId}/files`, { method: 'PUT', body: { files: changed } });
        setStatus(dirty.current.size ? 'unsaved' : 'saved');
      } catch (error) {
        names.forEach((n) => dirty.current.add(n));
        setStatus('error');
        clearTimeout(timer.current);
        timer.current = setTimeout(flush, 5000);
      }
    });
    return saving.current;
  }, [projectId]);

  const setContent = useCallback((name, content) => {
    if (live) return;
    show(filesRef.current.map((f) => (f.name === name ? { ...f, content } : f)));
    dirty.current.add(name);
    setStatus('unsaved');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 1200);
  }, [live, show, flush]);

  /** Replace the file list with what the server returned. */
  const reset = useCallback((next) => {
    if (live) return;
    dirty.current.clear();
    clearTimeout(timer.current);
    show(next);
    setStatus('saved');
  }, [live, show]);

  useEffect(() => {
    if (live) return undefined;
    const warn = (event) => {
      if (dirty.current.size) event.preventDefault();
    };
    addEventListener('beforeunload', warn);
    return () => {
      removeEventListener('beforeunload', warn);
      flush();
    };
  }, [live, flush]);

  useEffect(() => {
    if (!live) return undefined;
    const socket = io({ transports: ['websocket', 'polling'] });
    let current = null;

    const close = () => {
      current?.awareness.destroy();
      current?.doc.destroy();
      current = null;
      setSession(null);
    };

    const sendAwareness = () => current && socket.emit('awareness', encodeAwarenessUpdate(current.awareness, [current.doc.clientID]));

    socket.on('connect', async () => {
      const reply = await socket.emitWithAck('join', projectId);
      if (reply.error) return setStatus('error');
      close();
      const doc = new Y.Doc();
      const awareness = new Awareness(doc);
      current = { doc, awareness };
      Y.applyUpdate(doc, new Uint8Array(reply.state), 'remote');
      const order = filesRef.current.map((f) => f.name);
      const publish = () => show(readDoc(doc, order));
      doc.on('update', (update, origin) => {
        if (origin !== 'remote') socket.emit('doc:update', update);
        publish();
      });
      awareness.setLocalStateField('user', { name: user.name, color: COLORS[doc.clientID % COLORS.length] });
      awareness.on('update', (_, origin) => origin !== 'remote' && sendAwareness());
      publish();
      setSession({ doc, awareness });
      setStatus('live');
      sendAwareness();
    });
    socket.on('doc:update', (update) => current && Y.applyUpdate(current.doc, new Uint8Array(update), 'remote'));
    socket.on('awareness', (update) => current && applyAwarenessUpdate(current.awareness, new Uint8Array(update), 'remote'));
    socket.on('peer:joined', sendAwareness);
    socket.on('project:closed', () => closed.current?.());
    socket.on('disconnect', () => {
      // Edits are not accepted while offline: the document is reloaded on reconnect.
      socket.sendBuffer = [];
      close();
      setStatus('offline');
    });
    socket.on('connect_error', () => setStatus('offline'));
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      close();
    };
  }, [live, projectId, user.name, show]);

  return { files, status, session, setContent, reset, flush };
}
