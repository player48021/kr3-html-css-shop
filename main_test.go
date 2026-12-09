package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestQuoteAPIUsesCatalogPrices(t *testing.T) {
	handler := routes()
	request := httptest.NewRequest(http.MethodPost, "/api/cart/quote",
		strings.NewReader(`{"items":[{"id":"phase-75","quantity":1,"price":1}],"delivery":"courier","promo":" electron10 "}`))
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	var result cartQuote
	if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if response.Code != http.StatusOK || result.Total != 8131 || result.Discount != 849 || result.Shipping != 490 {
		t.Fatalf("status %d, quote %+v", response.Code, result)
	}
}

func TestQuoteAPIRejectsMalformedRequests(t *testing.T) {
	response := httptest.NewRecorder()
	routes().ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/api/cart/quote", strings.NewReader(`{"items":1}`)))
	if response.Code != http.StatusBadRequest {
		t.Fatalf("status %d, want 400", response.Code)
	}
}
