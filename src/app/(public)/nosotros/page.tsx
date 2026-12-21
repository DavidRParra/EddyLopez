import Image from "next/image";

function NosotrosPage() {
  return (
    <main className="w-full flex flex-col items-center justify-start px-4 py-3 md:py-2 gap-4 sm:gap-5">

      {/* TITULO */}
      <section className="w-full flex justify-center px-4 ">
        <h1 className="text-center font-bold !text-[3rem] sm:!text-[3rem] md:!text-[3.5rem]">
          Acerca de Nosotros
        </h1>
      </section>

      {/* INFORMACION */}
      <section
        className="w-[90vw] mx-auto max-w-600 mt-3 mb-3
          bg-gradient-to-b from-[#F5BA0F] to-[#ffffff]
          text-[#002861]
          rounded-[35px] sm:rounded-[45px] lg:rounded-[50px]
          px-6 py-5 sm:px-10 md:px-14 lg:px-16
          flex flex-col items-center gap-3 sm:gap-4
          font-bold
          text-[1.3rem] sm:text-[1.5rem] md:text-[1.6rem] lg:text-[1.8rem]
          leading-normal"
      >
        <p className="w-full  max-w-[80%] mx-auto text-center">
          Con una trayectoria de más de tres décadas en el sector inmobiliario,
          el arquitecto Eddy López se ha consolidado como un referente por su
          profesionalismo, visión estratégica y compromiso inquebrantable con
          la excelencia.
        </p>

        <p className="w-full  max-w-[80%] mx-auto text-center">
          Desde sus inicios en la ciudad de La Vega, ha liderado con éxito
          numerosos proyectos arquitectónicos y de inversión, adoptando un
          enfoque integral que articula diseño, construcción y asesoría
          personalizada. Esta metodología le ha permitido atender a más de
          2,000 clientes en todo el territorio nacional.
        </p>

        <p className="w-full  max-w-[80%] mx-auto text-center">
          Especializado en el diseño y desarrollo de proyectos residenciales y
          turísticos de alto rendimiento, el Arq. López ha creado espacios que
          armonizan elegancia, funcionalidad y durabilidad, respondiendo
          eficazmente a las exigencias del mercado contemporáneo.
        </p>

        <p className="w-full  max-w-[80%] mx-auto text-center">
          Actualmente, impulsa iniciativas de inversión en diversas regiones
          del país, con especial énfasis en zonas costeras, ofreciendo
          propuestas exclusivas que destacan por su alta rentabilidad y valor
          estético garantizado.
        </p>

        <p className="w-full  max-w-[80%] mx-auto text-center">
          Su ejercicio profesional se fundamenta en tres pilares esenciales:
          honestidad, innovación y resultados sostenibles, principios que
          orientan cada decisión y se reflejan en cada proyecto que desarrolla.
        </p>
      </section>

      {/* PERFILES */}
      <section className="w-full flex flex-col md:flex-row justify-center items-center gap-6 sm:gap-10 md:gap-20 mt-4 mb-3">

        {/* EDDY LOPEZ */}
        <div className="flex flex-col items-center text-center w-full md:w-auto gap-1">

          <div className="relative w-[12rem] h-[12rem] md:w-[16rem] md:h-[16rem] rounded-full overflow-hidden bg-gray-100">
            <Image
              src="/Eddy-Lopez-new.jpeg"
              alt="Arq. Eddy Lopez"
              fill
              sizes="(max-width: 767px) 12rem, 16rem"
              className="object-cover object-top"
            />
          </div>

          <h2 className="mt-2 font-light text-[1.6rem] sm:text-[1.5rem] md:text-[1.55rem] lg:text-[1.6rem]">
            Arq. Eddy Lopez
          </h2>

          <p className="max-w-[13rem] text-[1rem] sm:text-[0.85rem] md:text-[0.85rem] leading-tight font-medium">
            Director Ejecutivo y Agente de Bienes Raíces
          </p>

        </div>

        {/* SHERYL LOPEZ */}
        <div className="flex flex-col items-center text-center w-full md:w-auto gap-1">

          <div className="relative w-[12rem] h-[12rem] md:w-[16rem] md:h-[16rem] rounded-full overflow-hidden bg-gray-100">
            <Image
              src="/sheryl-lopez.png"
              alt="Arq. Sheryl Lopez"
              fill
              sizes="(max-width: 767px) 12rem, 16rem"
              className="object-cover object-[65%_center]"
            />
          </div>

          <h2 className="mt-2 font-light text-[1.4rem] sm:text-[1.5rem] md:text-[1.55rem] lg:text-[1.6rem]">
            Arq. Sheryl Lopez
          </h2>

          <p className="max-w-[13rem] text-[0.8rem] sm:text-[0.85rem] md:text-[0.85rem] leading-tight font-medium">
            Arquitecta Interiorista
          </p>

        </div>

      </section>

    </main>
  );
}

export default NosotrosPage;