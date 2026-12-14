CREATE TABLE propiedades (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(50) NOT NULL UNIQUE,
    slug VARCHAR(200) NOT NULL UNIQUE,

    tipo_propiedad VARCHAR(100) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    direccion VARCHAR(255) NOT NULL,
    descripcion TEXT NULL,

    ciudad_sector VARCHAR(100) NOT NULL,

    banos DECIMAL(3, 1) NULL,
    habitaciones INT NULL,
    parqueos INT NULL,
    niveles INT NULL,

    tamano DECIMAL(10, 2) NULL,
    unidad_tamano VARCHAR(20) NOT NULL DEFAULT 'm²',

    moneda ENUM('USD', 'DOP') NOT NULL DEFAULT 'USD',
    precio DECIMAL(14, 2) NOT NULL,
    tipo ENUM('venta', 'alquiler') NOT NULL,

    estado ENUM('disponible', 'vendido', 'alquilado') NOT NULL DEFAULT 'disponible',
    destacada BOOLEAN NOT NULL DEFAULT FALSE,

    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_filtros (estado, ciudad_sector, tipo_propiedad),
    INDEX idx_orden (destacada, creado_en)
);

CREATE TABLE imagenes_propiedades (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    propiedad_id INT NOT NULL,
    url VARCHAR(500) NOT NULL,
    es_portada BOOLEAN NOT NULL DEFAULT FALSE,
    orden INT NOT NULL DEFAULT 0,

    CONSTRAINT fk_imagenes_propiedad
        FOREIGN KEY (propiedad_id) REFERENCES propiedades(id)
        ON DELETE CASCADE,

    INDEX idx_propiedad_orden (propiedad_id, es_portada, orden)
);

CREATE TABLE usuarios (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('admin', 'editor', 'agente') NOT NULL DEFAULT 'editor',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);


INSERT INTO usuarios (nombre, email, password_hash, rol, activo) 
VALUES ('Eddy Lopez', 'eddy.lopez@example.com', 'eddylopez@admin.com', 'admin', TRUE);