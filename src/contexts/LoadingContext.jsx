import { createContext, useState } from "react";
import LoadingBlock from "@/components/ui/LoadingBlock";

const LoadingContext = createContext();

export const LoadingProvider = ({ children }) => {
  const [loading, setLoading] = useState(false);
  return (
    <LoadingContext.Provider value={{ loading, setLoading }}>
      {loading ? <LoadingBlock /> : null}
      {children}
    </LoadingContext.Provider>
  );
};
