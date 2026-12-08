// PageErrorBoundary (B1 P1 spec §3 pageError.*, rootError; RA-135): a page that throws is replaced by an
// ErrorState in catalog copy only. An Error's message is never rendered or logged. "Try again" remounts
// the page; a pushed or modal page also has Close.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ErrorState } from '../../../design/v2/components/ErrorState/ErrorState.tsx';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import { useShell } from '../navigation/shellContext.ts';

export interface PageErrorBoundaryProps {
  readonly children: React.ReactNode;
  /** A pushed or modal page's Close. */
  readonly onClose?: () => void;
  readonly testID?: string;
}

interface State { readonly failed: boolean; readonly attempt: number }

export class PageErrorBoundary extends React.Component<PageErrorBoundaryProps, State> {
  state: State = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  componentDidCatch(): void {
    // RA-135: nothing of the error is kept or logged.
  }

  render() {
    if (this.state.failed) {
      return <PageError onRetry={() => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }))} onClose={this.props.onClose} testID={this.props.testID} />;
    }
    return <React.Fragment key={this.state.attempt}>{this.props.children}</React.Fragment>;
  }
}

function PageError({ onRetry, onClose, testID = 'pageError' }: { onRetry: () => void; onClose?: () => void; testID?: string }) {
  const copy = useCopy();
  const tokens = useTokens();
  const { script, tier } = useShell();
  return (
    <View testID={testID} style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]}>
      <ErrorState
        title={copy.text('shell.error.title' as never)}
        retry={{ label: copy.text('shell.error.retry' as never), onPress: onRetry }}
        {...(onClose ? { close: { label: copy.text('shell.error.close' as never), onPress: onClose } } : {})}
        script={script}
        tier={tier}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
