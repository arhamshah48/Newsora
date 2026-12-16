package com.whatsnewpeeps.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "category")
public class Category {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String name;
    public String slug;
    public String description;
    @Column(name = "sort_order") public int sortOrder;
}
