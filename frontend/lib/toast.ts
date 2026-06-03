export type ToastType = "ajax-call" | "ajax-success" | "ws-event";

export type ToastItem = {
  id: number;
  message: string;
  type: ToastType;
  exiting: boolean;
};

type Listener = (items: ToastItem[]) => void;

let _items: ToastItem[] = [];
let _listeners: Listener[] = [];
let _nextId = 0;

function emit() {
  const snapshot = [..._items];
  _listeners.forEach((fn) => fn(snapshot));
}

export function toast(message: string, type: ToastType, ttl = 6000) {
  const id = _nextId++;
  _items = [..._items, { id, message, type, exiting: false }];
  emit();

  // Start exit animation 200ms before removal
  setTimeout(() => {
    _items = _items.map((i) => (i.id === id ? { ...i, exiting: true } : i));
    emit();
  }, ttl - 200);

  setTimeout(() => {
    _items = _items.filter((i) => i.id !== id);
    emit();
  }, ttl);
}

export function subscribe(fn: Listener): () => void {
  _listeners = [..._listeners, fn];
  fn([..._items]);
  return () => {
    _listeners = _listeners.filter((l) => l !== fn);
  };
}
