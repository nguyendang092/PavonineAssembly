/** Số request Firebase song song mặc định khi tải nhiều ngày — đủ nhanh mà không nghẽn kết nối. */
export const DEFAULT_FETCH_CONCURRENCY = 6;

/**
 * Chạy `fn` cho từng phần tử với tối đa `limit` tác vụ cùng lúc; kết quả giữ đúng thứ tự `items`.
 * Lỗi của một tác vụ làm cả lời gọi reject (như Promise.all).
 *
 * @template T, R
 * @param {readonly T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R>} fn
 * @returns {Promise<R[]>}
 */
export async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  const size = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: size }, worker));
  return results;
}
