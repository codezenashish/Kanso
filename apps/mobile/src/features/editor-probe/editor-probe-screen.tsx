import { useEffect, useRef, useState } from 'react';
import { Button, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { desktopFixture, inputFixture } from './editor-fixtures';
import { decodeEditorEvent, encodeEditorMessage } from './editor-protocol';
import { editorHtml } from './generated/editor-html';
import { commitAndReopenProbe, readProbeText } from './probe-storage';

const localPage = { html: editorHtml };

export function EditorProbeScreen() {
  // WebView defaults its extra-props type to undefined, which collapses its props to never.
  const webView = useRef<WebView<unknown>>(null);
  const currentSession = useRef(0);
  const nextRequest = useRef(0);
  const pendingSave = useRef<{ requestId: number; timeout: ReturnType<typeof setTimeout> } | null>(null);
  const saving = useRef(false);
  const [status, setStatus] = useState('Loading bundled editor…');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const dark = useColorScheme() === 'dark';

  useEffect(() => () => {
    if (pendingSave.current) clearTimeout(pendingSave.current.timeout);
  }, []);

  function load(content: string) {
    currentSession.current++;
    setLoaded(false);
    webView.current?.postMessage(encodeEditorMessage({ type: 'load', sessionId: currentSession.current, content }));
  }

  async function handleMessage({ nativeEvent }: WebViewMessageEvent) {
    const message = decodeEditorEvent(nativeEvent.data);
    if (!message) return;
    if (message.type === 'ready') {
      const startSession = currentSession.current;
      try {
        const saved = await readProbeText();
        if (currentSession.current !== startSession) return;
        load(saved ?? desktopFixture);
        setStatus(saved === null ? 'Desktop fixture loaded.' : 'Reopened saved text.');
      } catch {
        if (currentSession.current !== startSession) return;
        load(desktopFixture);
        setStatus('Could not open the probe database. Loaded the fixture.');
      }
      return;
    }
    if (message.sessionId !== currentSession.current) return;
    if (message.type === 'loaded') {
      setLoaded(true);
      return;
    }
    const pending = pendingSave.current;
    if (message.requestId !== pending?.requestId) return;
    clearTimeout(pending.timeout);
    pendingSave.current = null;
    if (message.type === 'unavailable') {
      saving.current = false;
      setBusy(false);
      setStatus('Finish composing text, then try again.');
      return;
    }
    try {
      await commitAndReopenProbe(message.content);
      setStatus('Text committed and reopened. SQLite rejected an orphaned row.');
    } catch {
      setStatus('Save verification failed. The editor still holds your text.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    const requestId = ++nextRequest.current;
    const timeout = setTimeout(() => {
      pendingSave.current = null;
      saving.current = false;
      setBusy(false);
      setStatus('The editor did not return a snapshot.');
    }, 3000);
    pendingSave.current = { requestId, timeout };
    webView.current?.postMessage(encodeEditorMessage({
      type: 'read', sessionId: currentSession.current, requestId,
    }));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark ? '#1B1B1A' : '#F2EEE5' }}>
      <View style={{ paddingHorizontal: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 18, color: dark ? '#F1ECE3' : '#262522' }}>
          Kanso editor probe
        </Text>
        <Text accessibilityLiveRegion="polite" style={{ color: dark ? '#F1ECE3' : '#262522' }}>
          {status}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button title="Save and reopen" disabled={!loaded || busy} onPress={save} />
          <Button title="Input sample" disabled={!loaded || busy} onPress={() => {
            load(inputFixture);
            setStatus('Input sample loaded.');
          }} />
        </View>
      </View>
      <WebView<unknown>
        ref={webView}
        source={localPage}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={({ url }) => url === 'about:blank'}
        onMessage={handleMessage}
        onError={() => { setLoaded(false); setStatus('Could not load the bundled editor.'); }}
        onRenderProcessGone={() => { setLoaded(false); setStatus('Editor stopped. Relaunch to reopen saved text.'); }}
        onContentProcessDidTerminate={() => { setLoaded(false); setStatus('Editor stopped. Relaunch to reopen saved text.'); }}
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        domStorageEnabled={false}
        keyboardDisplayRequiresUserAction
      />
    </SafeAreaView>
  );
}
