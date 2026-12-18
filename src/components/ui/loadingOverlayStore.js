/**
 * Nhiều khối đang tải cùng lúc (route + dữ liệu trang + modal) chỉ hiện MỘT lớp phủ toàn màn:
 * khối đăng ký sau cùng là khối hiển thị (thường là phần cụ thể nhất), các khối khác chỉ giữ chỗ.
 */

/** @type {string[]} */
let stack = [];
/** @type {Set<() => void>} */
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

/** @param {string} id */
export function registerLoadingOverlay(id) {
  stack = [...stack.filter((x) => x !== id), id];
  emit();
  return () => {
    stack = stack.filter((x) => x !== id);
    emit();
  };
}

/** @param {() => void} fn */
export function subscribeLoadingOverlay(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** @returns {string | null} */
export function getTopLoadingOverlay() {
  return stack.length ? stack[stack.length - 1] : null;
}
