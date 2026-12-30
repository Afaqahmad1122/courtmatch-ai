/** RN ↔ engine WebView message protocol (no WebView needed). */
import {
  ChunkBuffer,
  chunkString,
  commandScript,
  parseEngineMessage,
} from '../src/screens/aiCoach/engine/engineProtocol';

describe('commandScript', () => {
  it('calls the engine with the JSON command and ends with true', () => {
    const js = commandScript({ type: 'probe', id: 'c1', uri: "file:///a b/'x'.mp4" });
    expect(js).toBe(
      `window.aiCoachEngine && window.aiCoachEngine.run(${JSON.stringify({
        type: 'probe',
        id: 'c1',
        uri: "file:///a b/'x'.mp4",
      })}); true;`,
    );
    // The command is a JSON literal, so quotes in paths can't break out of it.
    const arg = js.slice(js.indexOf('run(') + 4, js.lastIndexOf('); true;'));
    expect(JSON.parse(arg).uri).toBe("file:///a b/'x'.mp4");
  });
});

describe('parseEngineMessage', () => {
  it('parses typed messages and ignores anything else', () => {
    expect(parseEngineMessage('{"type":"ready"}')).toEqual({ type: 'ready' });
    expect(
      parseEngineMessage('{"type":"probeProgress","id":"p1","phase":"probe","done":3,"total":40,"framesWithPlayer":3,"sightings":1}'),
    ).toMatchObject({ type: 'probeProgress', phase: 'probe', done: 3, sightings: 1 });
    expect(parseEngineMessage('not json')).toBeNull();
    expect(parseEngineMessage('{"foo":1}')).toBeNull();
    expect(parseEngineMessage('null')).toBeNull();
  });
});

describe('chunkString + ChunkBuffer', () => {
  it('round-trips a large payload in order', () => {
    const payload = JSON.stringify({ frames: Array.from({ length: 5000 }, (_, i) => ({ t: i / 30 })) });
    const parts = chunkString(payload, 1000);
    expect(parts.length).toBeGreaterThan(1);
    const buf = new ChunkBuffer();
    let out: string | null = null;
    parts.forEach((p, i) => {
      out = buf.add(i, parts.length, p);
      if (i < parts.length - 1) expect(out).toBeNull();
    });
    expect(out).toBe(payload);
  });

  it('reassembles out-of-order and duplicated pieces', () => {
    const buf = new ChunkBuffer();
    expect(buf.add(2, 3, 'c')).toBeNull();
    expect(buf.add(0, 3, 'a')).toBeNull();
    expect(buf.add(2, 3, 'c')).toBeNull();
    expect(buf.add(1, 3, 'b')).toBe('abc');
  });

  it('ignores invalid indexes and can be reused after completing', () => {
    const buf = new ChunkBuffer();
    expect(buf.add(5, 2, 'x')).toBeNull();
    expect(buf.add(0, 0, 'x')).toBeNull();
    expect(buf.add(0, 1, 'one')).toBe('one');
    expect(buf.add(0, 1, 'two')).toBe('two');
  });

  it('returns one empty chunk for an empty string', () => {
    expect(chunkString('')).toEqual(['']);
  });
});
