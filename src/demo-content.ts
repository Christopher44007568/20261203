import { sanitizeClipboardHtml } from './clipboard/sanitize';

export const DEMO_HTML = `
  <h2>Design system release · 24</h2>
  <p>
    <strong>Clipboard Bridge</strong> keeps formatting where it belongs and
    removes everything that should never travel between editors.
  </p>
  <ul>
    <li>Rich text receives semantic HTML, tables and image references.</li>
    <li>Code receives clean text and Markdown structure.</li>
  </ul>
  <table>
    <caption>Release readiness</caption>
    <thead>
      <tr><th>Surface</th><th>Format</th><th>Status</th></tr>
    </thead>
    <tbody>
      <tr><td>Rich text</td><td>Safe DOM</td><td>Ready</td></tr>
      <tr><td>Code</td><td>Markdown</td><td>Ready</td></tr>
      <tr><td>Fallback</td><td>Plain text</td><td>Always on</td></tr>
    </tbody>
  </table>
  <figure>
    <img src="/release-notes.svg" alt="Release 24 cover with layered green shapes">
    <figcaption>Image references survive; tracking payloads do not.</figcaption>
  </figure>
  <p onclick="window.__clipboardPwned = true">
    <a href="https://example.com/release-24" target="_blank">Read the release notes</a>
  </p>
  <script>window.__clipboardPwned = true</script>
  <style>.clipboard-stealer { display: block }</style>
  <div style="display: none">duplicate hidden payload</div>
`;

export const DEMO_TEXT =
  'Design system release · 24\n\nClipboard Bridge keeps formatting where it belongs and removes everything that should never travel between editors.';

export const DEMO_SANITIZED = sanitizeClipboardHtml(DEMO_HTML);
