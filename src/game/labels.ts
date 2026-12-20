export function logOpenLabel(humor: boolean): string {
  return humor ? 'Time Walk — ログを遡る' : 'ログを見る'
}

export function boardPreviewLabel(): string {
  return '盤面を再現'
}

export function timeWalkConfirmLabel(humor: boolean): string {
  return humor ? 'ここへ Time Walk' : 'この盤面に戻す'
}

export function cantLoseLabel(humor: boolean): string {
  return humor ? '敗北しない（白金の天使）' : '敗北しない'
}

export function newGameLabel(humor: boolean): string {
  return humor ? '新しい試合（Timetwister）' : '新しい試合'
}
