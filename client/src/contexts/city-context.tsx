import { createContext, useContext, useState } from "react";

interface CityContextValue {
  globalCity: string;
  setGlobalCity: (city: string) => void;
}

const CityContext = createContext<CityContextValue>({
  globalCity: "Delhi",
  setGlobalCity: () => {},
});

export function CityProvider({ children }: { children: React.ReactNode }) {
  const [globalCity, setGlobalCity] = useState("Delhi");
  return (
    <CityContext.Provider value={{ globalCity, setGlobalCity }}>
      {children}
    </CityContext.Provider>
  );
}

export function useCityContext() {
  return useContext(CityContext);
}
