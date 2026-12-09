package main

import (
	"embed"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

//go:embed *.html css js images data/products.json robots.txt
var site embed.FS

type product struct {
	ID    string `json:"id"`
	Price int    `json:"price"`
	Stock int    `json:"stock"`
}

type cartItem struct {
	ID       string `json:"id"`
	Quantity int    `json:"quantity"`
}

type cartRequest struct {
	Items    []cartItem `json:"items"`
	Delivery string     `json:"delivery"`
	Promo    string     `json:"promo"`
}

type cartLine struct {
	cartItem
	Amount int `json:"amount"`
}

type cartQuote struct {
	Lines      []cartLine `json:"lines"`
	Count      int        `json:"count"`
	Subtotal   int        `json:"subtotal"`
	Discount   int        `json:"discount"`
	Shipping   int        `json:"shipping"`
	Total      int        `json:"total"`
	PromoValid bool       `json:"promoValid"`
}

func calculateQuote(products []product, request cartRequest) cartQuote {
	quantities := make(map[string]int)
	for _, item := range request.Items {
		if item.Quantity > 0 {
			quantities[item.ID] = min(1000, quantities[item.ID]+min(item.Quantity, 1000))
		}
	}

	code := strings.ToUpper(strings.TrimSpace(request.Promo))
	hasDiscount := code == "ELECTRON10" || code == "IMPULSE10"
	quote := cartQuote{Lines: make([]cartLine, 0), PromoValid: code == "" || hasDiscount}
	for _, product := range products {
		quantity := min(quantities[product.ID], product.Stock)
		if quantity == 0 {
			continue
		}
		amount := product.Price * quantity
		quote.Lines = append(quote.Lines, cartLine{cartItem{product.ID, quantity}, amount})
		quote.Subtotal += amount
		quote.Count += quantity
	}
	if hasDiscount {
		quote.Discount = (quote.Subtotal + 5) / 10
	}
	quote.Total = quote.Subtotal - quote.Discount
	if request.Delivery == "courier" && quote.Count > 0 && quote.Total < 15000 {
		quote.Shipping = 490
		quote.Total += quote.Shipping
	}
	return quote
}

func routes() http.Handler {
	catalog, err := site.ReadFile("data/products.json")
	if err != nil {
		panic(err)
	}
	var products []product
	if err := json.Unmarshal(catalog, &products); err != nil {
		panic(err)
	}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/cart/quote", func(w http.ResponseWriter, r *http.Request) {
		var request cartRequest
		body := http.MaxBytesReader(w, r.Body, 16<<10)
		if err := json.NewDecoder(body).Decode(&request); err != nil {
			http.Error(w, "Invalid quote request", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		if err := json.NewEncoder(w).Encode(calculateQuote(products, request)); err != nil {
			log.Printf("write cart quote: %v", err)
		}
	})
	files := http.FileServer(http.FS(site))
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" || strings.HasSuffix(r.URL.Path, ".html") ||
			strings.HasPrefix(r.URL.Path, "/css/") || strings.HasPrefix(r.URL.Path, "/js/") ||
			strings.HasPrefix(r.URL.Path, "/images/") || r.URL.Path == "/data/products.json" ||
			r.URL.Path == "/robots.txt" {
			files.ServeHTTP(w, r)
			return
		}
		http.NotFound(w, r)
	})
	return mux
}

func main() {
	address := os.Getenv("SHOP_ADDR")
	if address == "" {
		address = "127.0.0.1:8080"
	}
	server := &http.Server{Addr: address, Handler: routes(), ReadHeaderTimeout: 5 * time.Second}
	log.Printf("Магазин Электрон: http://%s", address)
	log.Fatal(server.ListenAndServe())
}
