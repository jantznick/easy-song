// Expo SDK 52's CLI was written for tar 6, which has unfixed security holes.
// This hands it tar 8 in the shape it expects: a default export, the old
// `onentry` name, and extract() without a file returning a stream to pipe into.
// Remove when the app moves to a newer Expo SDK.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Writable } = require('stream');
const tar = require('tar-current');

const extract = (options, files, ...rest) => {
  const { onentry, ...others } = options || {};
  const opts = onentry ? { ...others, onReadEntry: onentry } : others;
  if (opts.file || opts.f) return tar.extract(opts, files, ...rest);

  // No file given: collect the stream in a temporary file, then unpack that.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tar-'));
  const file = path.join(dir, 'archive.tgz');
  const out = fs.createWriteStream(file);
  const clean = () => fs.rmSync(dir, { recursive: true, force: true });
  return new Writable({
    write: (chunk, encoding, done) => { out.write(chunk, encoding, done); },
    final: (done) => {
      out.end(() => {
        Promise.resolve(tar.extract({ ...opts, file }, files)).then(() => done(), done).finally(clean);
      });
    },
    destroy: (error, done) => { if (error) { out.destroy(); clean(); } done(error); },
  });
};

const shim = { ...tar, extract, x: extract };
shim.default = shim;
module.exports = shim;
