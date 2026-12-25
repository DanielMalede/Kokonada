// P13 the crash boundary. Put it at the root of the app, outside the store, the providers and the canvas, so that a failure
// of any of them is caught here and the crash screen shows instead of a white screen. "Reopen" mounts everything under it
// again from scratch. It reads the error only to make the short code (crashCode); it keeps neither the error nor its
// message or stack, and it writes nothing to any log.
import React from 'react';
import { Appearance, I18nManager, Linking, Platform } from 'react-native';
import type { ThemeName } from '../../../app/theme/pebble';
import type { Lang } from '../../../i18n/v3/t';
import { CrashScreen } from './CrashScreen';
import { crashCode } from './crashCode';
import { buildReportMailto } from './reportMail';

export type AppErrorBoundaryProps = {
  children?: React.ReactNode;
  /** The support address. None exists yet: leave it out and the report button stays hidden. */
  reportTo?: string | null;
  /** The build's version name, for the report mail. */
  appVersion?: string;
  /** The phone's model, for the report mail (Android's, by default). */
  phoneModel?: string;
  lang?: Lang;
  theme?: ThemeName;
  /** Opens a mailto: link (the system's, by default). */
  openMail?: (url: string) => unknown;
};

type State = { code: string | null };

export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, State> {
  state: State = { code: null };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { code: crashCode(error) };
  }

  /** The failed tree was unmounted when the boundary caught, so clearing the code mounts the app again from scratch. */
  private reopen = () => this.setState({ code: null });

  private report = () => {
    const { code } = this.state;
    const to = this.props.reportTo;
    if (!to || code === null) return;
    const url = buildReportMailto({ to, code, version: this.props.appVersion ?? '', model: this.model(), lang: this.lang() });
    try {
      const opened = (this.props.openMail ?? ((u: string) => Linking.openURL(u)))(url);
      if (opened && typeof (opened as Promise<unknown>).catch === 'function') (opened as Promise<unknown>).catch(() => undefined);
    } catch {
      // No mail app: nothing to open, and nothing to say about why (it could name the fault).
    }
  };

  private lang = (): Lang => this.props.lang ?? (I18nManager.isRTL ? 'he' : 'en');
  private theme = (): ThemeName => this.props.theme ?? (Appearance.getColorScheme() === 'light' ? 'day' : 'night');
  private model = (): string => this.props.phoneModel ?? (Platform.constants as { Model?: string } | undefined)?.Model ?? 'Android';

  render() {
    if (this.state.code === null) return <>{this.props.children}</>;
    return (
      <CrashScreen theme={this.theme()} lang={this.lang()} code={this.state.code} onReopen={this.reopen}
        onReport={this.props.reportTo ? this.report : undefined} />
    );
  }
}
