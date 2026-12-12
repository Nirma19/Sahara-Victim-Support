import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const requireFromFrontend = createRequire(path.join(frontendDir, 'package.json'));

// Bundle ChatScreen.jsx once into memory using esbuild (already in devDependencies)
const buildResult = await esbuild.build({
  entryPoints: [path.join(frontendDir, 'src', 'components', 'ChatScreen.jsx')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
  external: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
  jsx: 'automatic',
});

const bundledCode = buildResult.outputFiles[0].text;

function loadChatScreen() {
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', bundledCode);
  fn(mod.exports, requireFromFrontend, mod);
  return mod.exports.default;
}

// Minimal DOM environment sufficient for react-dom/client
function installDomEnv() {
  const listeners = new Map();

  class FakeElement {
    constructor(tagName) {
      this.tagName = String(tagName).toUpperCase();
      this.nodeType = 1;
      this.children = [];
      this.parentNode = null;
      this.style = {};
      this.attributes = {};
      this.eventListeners = new Map();
      this.textContent = '';
      this.value = '';
      this.disabled = false;
      this.title = '';
      this.type = '';
      this.className = '';
      this.ownerDocument = fakeDocument;
    }
    setAttribute(name, val) {
      this.attributes[name] = String(val);
      if (name === 'title') this.title = String(val);
      if (name === 'disabled') this.disabled = true;
    }
    removeAttribute(name) {
      delete this.attributes[name];
      if (name === 'disabled') this.disabled = false;
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    insertBefore(newNode, refNode) {
      if (!refNode) return this.appendChild(newNode);
      if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
      const idx = this.children.indexOf(refNode);
      newNode.parentNode = this;
      if (idx === -1) this.children.push(newNode);
      else this.children.splice(idx, 0, newNode);
      return newNode;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) this.children.splice(idx, 1);
      child.parentNode = null;
      return child;
    }
    addEventListener(type, fn) {
      if (!this.eventListeners.has(type)) this.eventListeners.set(type, new Set());
      this.eventListeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this.eventListeners.get(type)?.delete(fn);
    }
    dispatchEvent(event) {
      event.target = event.target || this;
      event.currentTarget = this;
      for (const fn of this.eventListeners.get(event.type) || []) fn(event);
      if (this.parentNode) this.parentNode.dispatchEvent(event);
      return true;
    }
    scrollIntoView() {}
    focus() {}
    click() {
      this.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    }
  }

  class FakeTextNode {
    constructor(text) {
      this.nodeType = 3;
      this.nodeValue = String(text);
      this.data = String(text);
      this.parentNode = null;
      this.ownerDocument = fakeDocument;
    }
  }

  const fakeDocument = {
    nodeType: 9,
    body: null,
    activeElement: null,
    defaultView: null,
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_ns, tag) => new FakeElement(tag),
    createTextNode: (text) => new FakeTextNode(text),
    addEventListener: (t, fn) => {
      if (!listeners.has(t)) listeners.set(t, new Set());
      listeners.get(t).add(fn);
    },
    removeEventListener: (t, fn) => listeners.get(t)?.delete(fn),
  };
  fakeDocument.body = new FakeElement('body');
  fakeDocument.documentElement = new FakeElement('html');
  fakeDocument.activeElement = fakeDocument.body;

  const fakeWindow = {
    document: fakeDocument,
    addEventListener: fakeDocument.addEventListener,
    removeEventListener: fakeDocument.removeEventListener,
    HTMLInputElement: FakeElement,
    HTMLTextAreaElement: FakeElement,
    HTMLSelectElement: FakeElement,
    HTMLIFrameElement: FakeElement,
    HTMLElement: FakeElement,
    Node: class {},
  };
  fakeDocument.defaultView = fakeWindow;

  globalThis.window = fakeWindow;
  globalThis.document = fakeDocument;
  globalThis.HTMLElement = FakeElement;
  globalThis.HTMLIFrameElement = FakeElement;
  globalThis.Node = fakeWindow.Node;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;

  return { fakeDocument, fakeWindow };
}

function findButtons(root) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    if (node.tagName === 'BUTTON') out.push(node);
    for (const c of node.children || []) walk(c);
  };
  walk(root);
  return out;
}

function findInputs(root) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    if (node.tagName === 'INPUT') out.push(node);
    for (const c of node.children || []) walk(c);
  };
  walk(root);
  return out;
}

function getAllText(node) {
  if (!node) return '';
  if (node.nodeType === 3) return node.nodeValue || node.data || '';
  return (node.children || []).map(getAllText).concat(node.textContent || '').join(' ');
}

function createDeferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = async (ticks = 6) => {
  for (let i = 0; i < ticks; i++) {
    await new Promise((r) => setTimeout(r, 0));
  }
};

async function setupChatScreen({
  chatStatusImpl,
  chatImpl,
  audioImpl,
  getUserMediaImpl,
  mediaRecorderFactory,
} = {}) {
  const { fakeDocument } = installDomEnv();
  const React = (await import('react')).default;
  const { createRoot } = await import('react-dom/client');
  const { act } = await import('react');

  const alerts = [];
  const fetchCalls = [];
  const activeTimers = new Set();
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;

  globalThis.alert = (msg) => alerts.push(msg);
  globalThis.setInterval = (fn, ms) => {
    const id = realSetInterval(fn, ms);
    activeTimers.add(id);
    return id;
  };
  globalThis.clearInterval = (id) => {
    if (id !== null && id !== undefined) activeTimers.delete(id);
    return realClearInterval(id);
  };

  globalThis.URL = {
    createObjectURL: () => 'blob:mock-url',
    revokeObjectURL: () => {},
  };

  globalThis.Blob = class MockBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts?.type || '';
    }
  };

  globalThis.FormData = class MockFormData {
    constructor() {
      this.entries = [];
    }
    append(k, v, name) {
      this.entries.push([k, v, name]);
    }
  };

  globalThis.fetch = async (url, opts) => {
    fetchCalls.push({ url, opts });
    if (url.startsWith('/api/chat-status')) {
      return chatStatusImpl
        ? chatStatusImpl(url, opts)
        : { ok: true, json: async () => ({ paused: false, recovery_progress: 0 }) };
    }
    if (url === '/api/chat') {
      return chatImpl
        ? chatImpl(url, opts)
        : { ok: true, json: async () => ({ reply: 'ok', type: 'answer', sources: [] }) };
    }
    if (url === '/api/chat-with-audio') {
      return audioImpl
        ? audioImpl(url, opts)
        : { ok: true, json: async () => ({ reply: 'audio ok', type: 'answer', sources: [] }) };
    }
    return { ok: true, json: async () => ({}) };
  };

  const createdStreams = [];
  const createdRecorders = [];

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async (constraints) => {
          if (getUserMediaImpl) return getUserMediaImpl(constraints);
          const track = { stopped: false, stop() { this.stopped = true; } };
          const stream = {
            tracks: [track],
            getTracks() { return this.tracks; },
          };
          createdStreams.push(stream);
          return stream;
        },
      },
    },
  });

  globalThis.MediaRecorder = class MockMediaRecorder {
    constructor(stream) {
      if (mediaRecorderFactory) return mediaRecorderFactory(stream);
      this.stream = stream;
      this.state = 'inactive';
      this.ondataavailable = null;
      this.onstop = null;
      this.onerror = null;
      createdRecorders.push(this);
    }
    start() {
      this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
      if (this.onstop) this.onstop();
    }
  };

  const ChatScreen = loadChatScreen();

  const container = fakeDocument.createElement('div');
  fakeDocument.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(React.createElement(ChatScreen, { sessionId: 'test-session-1' }));
    await flush();
  });

  const getMicButton = () =>
    findButtons(container).find(
      (b) => b.title === 'Record voice message' || b.title === 'Stop recording'
    );

  const unmount = async () => {
    await act(async () => {
      root.unmount();
      await flush();
    });
  };

  const restore = () => {
    for (const id of activeTimers) realClearInterval(id);
    activeTimers.clear();
    globalThis.setInterval = realSetInterval;
    globalThis.clearInterval = realClearInterval;
  };

  return {
    container,
    act,
    getMicButton,
    unmount,
    restore,
    alerts,
    fetchCalls,
    createdStreams,
    createdRecorders,
    activeTimers,
  };
}

test('Task 1: unmount while getUserMedia is pending stops stream immediately when granted later', async () => {
  const deferred = createDeferred();
  const track = { stopCount: 0, stop() { this.stopCount += 1; } };
  const stream = { getTracks: () => [track] };
  let recorderConstructed = false;

  const env = await setupChatScreen({
    getUserMediaImpl: () => deferred.promise,
    mediaRecorderFactory: () => {
      recorderConstructed = true;
      return {};
    },
  });

  try {
    await env.act(async () => {
      env.getMicButton().click();
    });

    // User navigates away before granting permission
    await env.unmount();

    // User subsequently grants permission
    await env.act(async () => {
      deferred.resolve(stream);
      await flush();
    });

    assert.equal(track.stopCount, 1);
    assert.equal(recorderConstructed, false);
    assert.equal(
      env.fetchCalls.some((c) => c.url === '/api/chat-with-audio'),
      false
    );
    assert.equal(env.alerts.length, 0);
    assert.equal(env.activeTimers.size, 0);
  } finally {
    env.restore();
  }
});

test('Task 4: getUserMedia rejection shows alert and leaves recording clean', async () => {
  const env = await setupChatScreen({
    getUserMediaImpl: async () => {
      throw new Error('Permission denied');
    },
  });

  try {
    await env.act(async () => {
      env.getMicButton().click();
      await flush();
    });

    assert.equal(env.alerts.length, 1);
    assert.equal(env.getMicButton().title, 'Record voice message');
    assert.equal(env.activeTimers.size, 0);
  } finally {
    await env.restore();
  }
});

test('Task 2: unmount while recording stops MediaRecorder, stops tracks, clears timer, and sends no audio', async () => {
  const env = await setupChatScreen();

  try {
    await env.act(async () => {
      env.getMicButton().click();
      await flush();
    });

    assert.equal(env.createdRecorders.length, 1);
    assert.equal(env.createdRecorders[0].state, 'recording');
    assert.equal(env.activeTimers.size, 1);

    await env.unmount();

    assert.equal(env.createdRecorders[0].state, 'inactive');
    assert.equal(env.createdStreams[0].tracks[0].stopped, true);
    assert.equal(env.activeTimers.size, 0);
    assert.equal(
      env.fetchCalls.some((c) => c.url === '/api/chat-with-audio'),
      false
    );
  } finally {
    env.restore();
  }
});

test('Task 3: automatic pause during active recording stops recorder, stops tracks, and suppresses upload', async () => {
  const env = await setupChatScreen({
    chatImpl: async () => ({
      ok: true,
      json: async () => ({
        reply: 'Paused',
        type: 'paused',
        recovery_progress: 0,
      }),
    }),
  });

  try {
    // Start recording
    await env.act(async () => {
      env.getMicButton().click();
      await flush();
    });
    assert.equal(env.createdRecorders[0].state, 'recording');

    // Trigger a chat response that pauses the session while recording is active
    const starterBtn = findButtons(env.container).find((b) =>
      getAllText(b).includes('cyberstalking')
    );
    await env.act(async () => {
      starterBtn.click();
      await flush();
    });

    assert.equal(env.createdRecorders[0].state, 'inactive');
    assert.equal(env.createdStreams[0].tracks[0].stopped, true);
    assert.equal(env.activeTimers.size, 0);
    assert.equal(
      env.fetchCalls.some((c) => c.url === '/api/chat-with-audio'),
      false
    );
  } finally {
    env.restore();
  }
});

test('Task 3: pause arriving while getUserMedia is pending stops stream and does not start recording', async () => {
  const statusDeferred = createDeferred();
  const micDeferred = createDeferred();
  const track = { stopped: false, stop() { this.stopped = true; } };
  let recorderConstructed = false;

  const env = await setupChatScreen({
    chatStatusImpl: () => statusDeferred.promise,
    getUserMediaImpl: () => micDeferred.promise,
    mediaRecorderFactory: () => {
      recorderConstructed = true;
      return {};
    },
  });

  try {
    await env.act(async () => {
      env.getMicButton().click();
    });

    // Session becomes paused while permission prompt is open
    await env.act(async () => {
      statusDeferred.resolve({
        ok: true,
        json: async () => ({ paused: true, recovery_progress: 2 }),
      });
      await flush();
    });

    // User grants permission after pause
    await env.act(async () => {
      micDeferred.resolve({ getTracks: () => [track] });
      await flush();
    });

    assert.equal(track.stopped, true);
    assert.equal(recorderConstructed, false);
    assert.equal(
      env.fetchCalls.some((c) => c.url === '/api/chat-with-audio'),
      false
    );
  } finally {
    env.restore();
  }
});

test('Task 4: rapid stop then immediate restart isolates chunks and timers between recorders', async () => {
  const recorders = [];
  const env = await setupChatScreen({
    mediaRecorderFactory: (stream) => {
      const r = {
        stream,
        state: 'inactive',
        ondataavailable: null,
        onstop: null,
        onerror: null,
        start() { this.state = 'recording'; },
        // Async stop (like real browser MediaRecorder)
        stop() { this.state = 'inactive'; },
      };
      recorders.push(r);
      return r;
    },
  });

  try {
    // Start recorder 1
    await env.act(async () => {
      env.getMicButton().click();
      await flush();
    });
    assert.equal(recorders.length, 1);

    // Click stop on recorder 1 (onstop hasn't fired yet)
    await env.act(async () => {
      env.getMicButton().click();
    });

    // Immediately start recorder 2 before recorder 1's onstop fires
    await env.act(async () => {
      env.getMicButton().click();
      await flush();
    });
    assert.equal(recorders.length, 2);
    assert.equal(env.activeTimers.size, 1);

    // Recorder 1 flushes data and stops late
    await env.act(async () => {
      recorders[0].ondataavailable({ data: { size: 5, id: 'r1' } });
      await recorders[0].onstop();
    });

    // Recorder 2's timer must still be active and its chunks untouched
    assert.equal(env.activeTimers.size, 1);

    await env.act(async () => {
      recorders[1].ondataavailable({ data: { size: 7, id: 'r2' } });
      await recorders[1].onstop();
    });

    assert.equal(env.activeTimers.size, 0);
    const audioUploads = env.fetchCalls.filter((c) => c.url === '/api/chat-with-audio');
    assert.equal(audioUploads.length, 2);

    const firstBlob = audioUploads[0].opts.body.entries.find(([k]) => k === 'file')[1];
    const secondBlob = audioUploads[1].opts.body.entries.find(([k]) => k === 'file')[1];
    assert.deepEqual(firstBlob.parts, [{ size: 5, id: 'r1' }]);
    assert.deepEqual(secondBlob.parts, [{ size: 7, id: 'r2' }]);
  } finally {
    env.restore();
  }
});

test('Task 4: MediaRecorder construction failure and onerror clean up tracks, timer, and UI state', async () => {
  let shouldThrow = true;
  const recorders = [];
  const env = await setupChatScreen({
    mediaRecorderFactory: (stream) => {
      if (shouldThrow) throw new Error('Unsupported');
      const r = {
        stream,
        state: 'inactive',
        ondataavailable: null,
        onstop: null,
        onerror: null,
        start() { this.state = 'recording'; },
        stop() { this.state = 'inactive'; if (this.onstop) this.onstop(); },
      };
      recorders.push(r);
      return r;
    },
  });

  try {
    // 1. Construction failure
    await env.act(async () => {
      env.getMicButton().click();
      await flush();
    });
    assert.equal(env.alerts.length, 1);
    assert.equal(env.getMicButton().title, 'Record voice message');
    assert.equal(env.activeTimers.size, 0);

    // 2. Successful start, then recorder.onerror fires
    shouldThrow = false;
    await env.act(async () => {
      env.getMicButton().click();
      await flush();
    });
    assert.equal(recorders.length, 1);
    assert.equal(env.getMicButton().title, 'Stop recording');
    assert.equal(env.activeTimers.size, 1);

    await env.act(async () => {
      recorders[0].onerror(new Error('Hardware error'));
      await flush();
    });

    assert.equal(env.getMicButton().title, 'Record voice message');
    assert.equal(env.activeTimers.size, 0);
    assert.equal(env.createdStreams.at(-1).tracks[0].stopped, true);
    assert.equal(
      env.fetchCalls.some((c) => c.url === '/api/chat-with-audio'),
      false
    );
  } finally {
    env.restore();
  }
});
