export function validTask(task) {
  return task !== null && typeof task === 'object' && !Array.isArray(task) &&
    typeof task.title === 'string' && task.title.trim().length > 0 && task.title.length <= 120 &&
    ['low', 'normal', 'high'].includes(task.priority);
}
