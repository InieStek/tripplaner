## TripPlanner - MVP

### Główny problem
Ręczne wyszukiwanie atrakcji, sprawdzanie ich lokalizacji na mapie i układanie sensownego planu dnia dla nowego miasta jest czasochłonne i logistycznie męczące, przez co planowanie podróży staje się frustrujące.

### Najmniejszy zestaw funkcjonalności
- **Automatyczne ładowanie bazy miejsc (POI):** Po wpisaniu celu podróży i dat (np. Nowy Jork, 11–18 listopada) aplikacja automatycznie wyświetla pulę popularnych atrakcji w danej lokalizacji.
- **Wybór i oznaczanie (CRUD):** Możliwość dodawania atrakcji z puli do swojego planu, ręcznego tworzenia własnych punktów oraz ich edycji/usuwania.
- **Oś czasu (Timeline) wyjazdu:** Przejrzysty podział podróży dzień po dniu, umożliwiający przypisywanie wybranych atrakcji do konkretnych dat.
- **Interaktywna, darmowa mapa:** Wizualizacja wszystkich zaplanowanych punktów na mapie w celu łatwego planowania tras spacerowych.
- **System kont bez haseł:** Bezpieczna autoryzacja użytkowników (Google Auth + Magic Link) w celu przechowywania planów podróży przypisanych do konkretnego konta.

### Co NIE wchodzi w zakres MVP
- Wyszukiwanie i rezerwacja lotów/hoteli (aplikacja skupia się wyłącznie na planowaniu czasu na miejscu, a nie na rezerwacjach)
- Optymalizacja trasy przez AI (automatyczne układanie kolejności zwiedzania przez algorytmy – użytkownik sam decyduje, co robi danego dnia)
- Współdzielenie planu na żywo (wspólne edytowanie wyjazdu przez wielu użytkowników jednocześnie / multiplayer)
- Obsługa plików i załączników (przechowywanie biletów PDF czy rezerwacji z Booking wewnątrz aplikacji)
- Dedykowana aplikacja mobilna (na początek tylko w pełni responsywna aplikacja webowa)

### Kryteria sukcesu
- 70% punktów w planach podróży użytkowników pochodzi z automatycznie podpowiedzianej puli miejsc (potwierdzenie, że darmowe źródło POI podaje trafne atrakcje)
- Użytkownik jest w stanie zaplanować kompletny, 7-dniowy wyjazd w czasie krótszym niż 10 minut