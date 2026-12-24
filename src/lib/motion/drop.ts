/** Lets people drop a file anywhere on the page, not only on the sheet. */

interface DropWatcher {
  onOver: () => void;
  onOut: () => void;
  onFile: (file: File) => void;
}

export function watchDrops({ onOver, onOut, onFile }: DropWatcher): () => void {
  const stop = new AbortController();
  const { signal } = stop;
  const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
  // Entering a child fires "leave" for its parent, so we count how deep we are.
  let depth = 0;
  addEventListener("dragenter", (event) => {
    if (!hasFile(event)) return;
    event.preventDefault();
    if (depth++ === 0) onOver();
  }, { signal });
  addEventListener("dragover", (event) => hasFile(event) && event.preventDefault(), { signal });
  addEventListener("dragleave", (event) => {
    if (hasFile(event) && --depth <= 0) {
      depth = 0;
      onOut();
    }
  }, { signal });
  addEventListener("drop", (event) => {
    if (!hasFile(event)) return;
    event.preventDefault();
    depth = 0;
    const file = event.dataTransfer?.files[0];
    if (file) onFile(file);
    else onOut();
  }, { signal });
  return () => stop.abort();
}
