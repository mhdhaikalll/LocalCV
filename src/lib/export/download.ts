/** Save text as a file, without it leaving the browser. */
export function downloadText(name: string, text: string, type = "application/json"): void {
  downloadFile(name, new Blob([text], { type }));
}

export function downloadFile(name: string, data: Blob): void {
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
