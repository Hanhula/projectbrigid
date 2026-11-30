import NavBar from "@/components/ui/Navbar/navbar";
import "@/styles/globals.css";
import "@/styles/globals.scss";
import type { AppProps } from "next/app";
import { Provider } from "react-redux";
import persistStoreWrapper, { wrapper } from "@/components/store/store";
import { PersistGate } from "redux-persist/integration/react";
import Loading from "@/components/ui/Loading/loading";
import GlobalNotifications from "@/components/ui/Notifications/global-notifications";
import Footer from "@/components/ui/Footer/footer";
import { useEffect, useMemo } from "react";
import { resolveSessionStatus } from "@/components/auth/session-client";
import { setSessionStatus } from "@/components/store/authSlice";

// The following import prevents a Font Awesome icon server-side rendering bug,
// where the icons flash from a very large icon down to a properly sized one:
import "@fortawesome/fontawesome-svg-core/styles.css";
// Prevent fontawesome from adding its CSS since we did it manually above:
import { config } from "@fortawesome/fontawesome-svg-core";
config.autoAddCss = false;

function App({ Component, ...rest }: AppProps) {
  const { store, props } = wrapper.useWrappedStore(rest);
  const { pageProps } = props;
  const persistor = useMemo(() => persistStoreWrapper(store), [store]);

  // The session cookie is HttpOnly, so the server has to tell the client
  // whether one exists. Tokens written by older builds are migrated here too.
  useEffect(() => {
    let cancelled = false;

    resolveSessionStatus().then((status) => {
      if (!cancelled) {
        store.dispatch(setSessionStatus(status));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [store]);

  return (
    <Provider store={store}>
      <PersistGate loading={<Loading></Loading>} persistor={persistor}>
        <div className="global-container">
          <NavBar />
          <Component {...pageProps} />
          <Footer />
          <GlobalNotifications />
        </div>
      </PersistGate>
    </Provider>
  );
}

export default App;
