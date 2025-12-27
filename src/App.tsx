import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { X, Loader2, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

// --- TYPES ---
type Pokemon = {
  name: string;
  image: string;
  types: string[];
  abilities: string[];
};

type PlayerData = {
  player: string;
  pokemon: Pokemon | null;
  hint: { label: string; value: string } | null;
  isImpostor: boolean;
  seen: boolean;
};

const typeTranslation: Record<string, string> = {
  normal: "Normal",
  fighting: "Lucha",
  flying: "Volador",
  poison: "Veneno",
  ground: "Tierra",
  rock: "Roca",
  bug: "Bicho",
  ghost: "Fantasma",
  steel: "Acero",
  fire: "Fuego",
  water: "Agua",
  grass: "Planta",
  electric: "Eléctrico",
  psychic: "Psíquico",
  ice: "Hielo",
  dragon: "Dragón",
  dark: "Siniestro",
  fairy: "Hada",
};

export default function App() {
  // --- STATE ---
  const [players, setPlayers] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [numImpostors, setNumImpostors] = useState(1);
  const [gameState, setGameState] = useState<"setup" | "playing">("setup");
  const [roundData, setRoundData] = useState<PlayerData[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  
  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState<number | null>(null);

  // --- HANDLERS ---

  const addPlayer = () => {
    if (inputValue.trim()) {
      setPlayers([...players, inputValue.trim().toUpperCase()]);
      setInputValue("");
    }
  };

  const removePlayer = (index: number) => {
    setPlayers(players.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") addPlayer();
  };

  const startGameFlow = () => {
    if (players.length < 3) {
      alert("Se necesitan al menos 3 jugadores.");
      return;
    }
    if (numImpostors >= players.length) {
      alert("Demasiados impostores para tan pocos jugadores.");
      return;
    }
    setGameState("playing");
    initGame();
  };

  const fetchRandomPokemon = async (): Promise<Pokemon> => {
    const id = Math.floor(Math.random() * 898) + 1;
    const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
    const data = await response.json();

    const types = data.types.map((t: any) => typeTranslation[t.type.name] || t.type.name);
    
    // Fetch abilities in Spanish
    const abilitiesPromises = data.abilities.map(async (a: any) => {
      try {
        const abilityRes = await fetch(a.ability.url);
        const abilityData = await abilityRes.json();
        const spanishName = abilityData.names.find((n: any) => n.language.name === "es")?.name;
        return spanishName || a.ability.name.replace("-", " ");
      } catch (e) {
        return a.ability.name.replace("-", " ");
      }
    });
    
    const abilities = await Promise.all(abilitiesPromises);

    return {
      name: data.name,
      image: data.sprites.other?.["official-artwork"]?.front_default || data.sprites.front_default,
      types,
      abilities,
    };
  };

  const initGame = async () => {
    setLoading(true);
    setStatusText("Cazando un Pokémon...");
    setRoundData([]);

    try {
      const pokeCommon = await fetchRandomPokemon();
      const impostorIndices = new Set<number>();
      while (impostorIndices.size < numImpostors) {
        impostorIndices.add(Math.floor(Math.random() * players.length));
      }

      const showTypesHint = Math.random() > 0.5;
      const newRoundData: PlayerData[] = players.map((player, index) => {
        const isImpostor = impostorIndices.has(index);
        let impostorHint = null;

        if (isImpostor) {
          impostorHint = {
            label: showTypesHint ? "PISTA: TIPOS" : "PISTA: HABILIDADES",
            value: showTypesHint ? pokeCommon.types.join(", ") : pokeCommon.abilities.join(", "),
          };
        }

        return {
          player,
          pokemon: isImpostor ? null : pokeCommon,
          hint: impostorHint,
          isImpostor,
          seen: false,
        };
      });

      setRoundData(newRoundData);
      setStatusText("");
    } catch (error) {
      console.error(error);
      setStatusText("Error de conexión :(");
    } finally {
      setLoading(false);
    }
  };

  const revealCard = (index: number) => {
    if (roundData[index].seen) return;
    setCurrentCardIndex(index);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    if (currentCardIndex !== null) {
      const newData = [...roundData];
      newData[currentCardIndex].seen = true;
      setRoundData(newData);
      
      // Check if all seen
      if (newData.every((p) => p.seen)) {
        const randomIndex = Math.floor(Math.random() * players.length);
        const starterName = players[randomIndex];
        setStatusText(`Empieza hablando ${starterName}`);
      }
    }
    setCurrentCardIndex(null);
  };

  const currentCard = currentCardIndex !== null ? roundData[currentCardIndex] : null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans transition-colors duration-300">
      {/* HEADER */}
      <header className="border-b bg-card/50 backdrop-blur-sm p-4 text-center sticky top-0 z-10 flex flex-col items-center">
        <img src="/logo.png" alt="Poke Impostor Logo" className="w-32 h-auto drop-shadow-md hover:scale-105 transition-transform duration-300" />
        <h1 className="text-xs font-bold tracking-[0.3em] text-primary uppercase mt-2 opacity-80">
          Poke-Impostor
        </h1>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 w-full max-w-2xl mx-auto p-6 flex flex-col gap-6">
        
        {gameState === "setup" && (
          <section className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="border-none shadow-lg bg-card/80 backdrop-blur-sm">
              <CardContent className="pt-6 space-y-6">
                <div className="text-center space-y-2">
                  <h2 className="text-2xl font-bold text-foreground">Jugadores</h2>
                  <p className="text-muted-foreground">
                    Añade nombres y elige cuántos impostores habrá.
                  </p>
                </div>

                <div className="flex gap-2">
                  <Input
                    placeholder="Nombre del jugador"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="text-lg h-12"
                  />
                  <Button onClick={addPlayer} size="icon" className="h-12 w-12 shrink-0 rounded-xl">
                    <span className="text-2xl">+</span>
                  </Button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                  {players.map((player, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 border border-border/50 transition-all hover:bg-secondary"
                    >
                      <span className="font-medium text-lg">{player}</span>
                      <button
                        onClick={() => removePlayer(idx)}
                        className="text-muted-foreground hover:text-destructive transition-colors p-2"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  ))}
                  {players.length === 0 && (
                    <div className="text-center py-8 bg-secondary/20 rounded-xl border-dashed border-2 border-border">
                      <p className="text-muted-foreground">No hay jugadores aún.</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between bg-secondary/30 p-4 rounded-xl border border-border/50">
                  <span className="font-medium text-muted-foreground">Nº Impostores</span>
                  <Input
                    type="number"
                    min={1}
                    max={3}
                    value={numImpostors}
                    onChange={(e) => setNumImpostors(parseInt(e.target.value) || 1)}
                    className="w-24 text-center font-bold text-lg"
                  />
                </div>

                <Button 
                  onClick={startGameFlow} 
                  size="lg"
                  className="w-full text-lg font-bold py-8 rounded-xl shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  COMENZAR PARTIDA
                </Button>
                
                <p className="text-center text-sm text-muted-foreground">
                  Tip: mínimo 3 jugadores.
                </p>
              </CardContent>
            </Card>
          </section>
        )}

        {gameState === "playing" && (
          <section className="flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-300">
            
            {loading && (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <p className="text-muted-foreground animate-pulse">Buscando Pokémon...</p>
              </div>
            )}

            {statusText && !loading && (
              <div className={cn(
                "text-center transition-all duration-500",
                statusText.includes("Empieza hablando") 
                  ? "text-foreground font-bold text-xl"
                  : "p-6 rounded-2xl border shadow-sm bg-card border-border text-muted-foreground"
              )}>
                {statusText.includes("Empieza hablando") ? (
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-black text-lg font-normal">Empieza hablando</span>
                    <span className="text-3xl font-black tracking-tight text-black">
                      {statusText.replace("Empieza hablando ", "")}
                    </span>
                  </div>
                ) : (
                  statusText
                )}
              </div>
            )}

            {!loading && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {roundData.map((data, idx) => (
                  <Card
                    key={idx}
                    onClick={() => revealCard(idx)}
                    className={cn(
                      "cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-xl border-2",
                      data.seen 
                        ? "opacity-40 grayscale bg-secondary border-transparent pointer-events-none" 
                        : "bg-card border-border hover:border-primary/50"
                    )}
                  >
                    <CardContent className="flex items-center justify-center h-32 sm:h-40 p-4 text-center">
                      <h3 className="font-bold text-xl sm:text-2xl break-words w-full text-foreground">
                        {data.player}
                      </h3>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            <div className="flex gap-4 mt-4">
              <Button onClick={initGame} size="lg" className="flex-1 font-bold text-xl h-20 rounded-2xl shadow-md">
                Nueva ronda
              </Button>
              <Button 
                variant="secondary" 
                size="lg"
                onClick={() => setGameState("setup")} 
                className="h-20 w-20 rounded-2xl border border-border shadow-sm shrink-0 p-0"
              >
                <Settings className="h-8 w-8" />
              </Button>
            </div>
          </section>
        )}
      </main>

      {/* REVEAL MODAL */}
      <Dialog open={modalOpen} onOpenChange={(open) => !open && handleCloseModal()}>
        <DialogContent className="sm:max-w-md border-none shadow-2xl bg-card text-card-foreground">
          <DialogHeader>
            <DialogTitle className="text-center text-muted-foreground text-sm font-medium uppercase tracking-wider">
              Turno de <span className="text-foreground font-bold text-base ml-1">{currentCard?.player}</span>
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex flex-col items-center py-6">
            {currentCard?.isImpostor ? (
              <>
                <div className="text-9xl mb-6 animate-pulse drop-shadow-lg">🤫</div>
                <h2 className="text-4xl font-black text-primary uppercase tracking-widest mb-3 text-center">
                  ¡Impostor!
                </h2>
                <p className="text-center text-muted-foreground text-lg mb-8 font-medium">
                  Miente. Finge que conoces el Pokémon.
                </p>
                
                {currentCard.hint && (
                  <div className="w-full text-center p-6">
                    <span className="block text-xs font-extrabold text-muted-foreground tracking-widest uppercase mb-2">
                      {currentCard.hint.label}
                    </span>
                    <span className="text-3xl font-black capitalize text-black">
                      {currentCard.hint.value}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                {currentCard?.pokemon && (
                  <div className="relative mb-6 group">
                    <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full opacity-50 group-hover:opacity-75 transition-opacity"></div>
                    <img 
                      src={currentCard.pokemon.image} 
                      alt={currentCard.pokemon.name}
                      className="relative w-56 h-56 object-contain drop-shadow-2xl transition-transform duration-500 hover:scale-110"
                    />
                  </div>
                )}
                <h2 className="text-4xl font-black capitalize mb-2 text-foreground text-center">
                  {currentCard?.pokemon?.name}
                </h2>
                <p className="text-muted-foreground font-medium text-lg">Memoriza el Pokémon.</p>
              </>
            )}
          </div>

          <DialogFooter className="sm:justify-center pt-2">
            <Button 
              onClick={handleCloseModal} 
              size="lg" 
              className="w-full sm:w-auto min-w-[200px] rounded-full font-bold text-lg shadow-lg hover:shadow-xl transition-all"
            >
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
