'use client';
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { FaChevronDown, FaSearch } from "react-icons/fa";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";

export default function Home() {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  
  // Estados para las imágenes del carrusel dinámicas
  const [carruselImages, setCarruselImages] = useState<any[]>([]);

  // Cargar las imágenes del carrusel desde la API filtradas por "carrusel"
  useEffect(() => {
    const fetchCarruselImages = async () => {
      try {
        const res = await fetch("/apis/imagenes?ubicacion=carrusel");
        const data = await res.json();
        if (res.ok && data.success) {
          setCarruselImages(data.images || []);
        }
      } catch (err) {
        console.error("Error al cargar las imágenes del carrusel", err);
      }
    };

    fetchCarruselImages();
  }, []);

  const settings = {
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplaySpeed: 5000,
    autoplay: true,
    cssEase: "linear"
  };

  return (
    <div className="mt-3 overflow-x-hidden">
      <div className="flex flex-col items-center max-w-[100vw] mx-auto justify-center px-4 md:px-0">
        
        {/* CARRUSEL RESPONSIVE DINÁMICO */}
        <div className="w-[92vw] md:w-[75vw] my-4">
          {carruselImages.length === 0 ? (
            <div className="w-full h-[30vh] sm:h-[50vh] md:h-[80vh] flex items-center justify-center bg-gray-100 rounded-lg text-gray-500">
              Cargando carrusel o no hay imágenes disponibles...
            </div>
          ) : (
            <Slider {...settings} className="w-full">
              {carruselImages.map((img) => (
                <div key={img.id} className="w-full h-[30vh] sm:h-[50vh] md:h-[80vh]">
                  <img 
                    src={img.file_path} 
                    alt={img.title || "Imagen carrusel"} 
                    className="w-full h-full object-cover rounded-lg shadow-sm" 
                  />
                </div>
              ))}
            </Slider>
          )}
        </div>

      </div>
    </div>
  );
}