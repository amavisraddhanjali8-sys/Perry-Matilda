import PageRoute from "./Context/PageRoute";
import FirebaseErrorBoundary from "./components/FirebaseErrorBoundary";

function App() {
  return (
    <FirebaseErrorBoundary>
      <PageRoute />
    </FirebaseErrorBoundary>
  );
}

export default App;
