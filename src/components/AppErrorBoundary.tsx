import { Component, type ReactNode } from 'react';
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="wrap page-intro" role="alert"><h1>Sayfa yüklenemedi</h1><p>Bağlantınızı kontrol edip sayfayı yenileyin. Sipariş işlemi sırasında hata olduysa yeniden sipariş göndermeden önce işletmeyle doğrulayın.</p><button type="button" className="btn btn-brand" onClick={() => window.location.reload()}>Sayfayı yenile</button></main>;
  }
}
